"""Behavioral fixtures for the bounded public-metadata ingestion pipeline."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('radar', ROOT / 'scripts/update_radar.py')
radar = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(radar)
NOW = '2026-11-30T12:00:00Z'
EARLIER = '2026-11-20T12:00:00Z'


def paper(identifier='doi:10.2139/ssrn.123', **changes):
    result = {'id': identifier, 'doi': '10.2139/ssrn.123', 'title': 'Economic incentives',
              'sourceId': 'ssrn', 'sourceUrl': 'https://doi.org/10.2139/ssrn.123',
              'discoveredAt': EARLIER, 'lastSeenAt': EARLIER,
              'classification': 'discovered_paper', 'abstractAvailable': False,
              'evidenceAccess': 'metadata_only', 'domains': []}
    return {**result, **changes}


def question(identifier='q1', **changes):
    result = {'id': identifier, 'paperId': paper()['id'], 'sourceId': 'ssrn',
              'sourceUrl': paper()['sourceUrl'], 'sourceQuote': 'We leave this characterization for future research.',
              'sourceLocation': 'abstract', 'origin': 'automatic', 'reviewStatus': 'needs_review',
              'status': 'author_open_statement', 'discoveredAt': EARLIER, 'lastSeenAt': EARLIER}
    return {**result, **changes}


class QueueClient:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def fetch(self, url, *args):
        self.calls.append(url)
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


class EvidenceRulesTests(unittest.TestCase):
    def test_solved_or_negated_motivation_is_not_an_open_direction(self):
        cases = [
            'We resolve what remains an open question.',
            'Whether incentives work remains an open question. We answer it in this paper.',
            'Whether projects benefit residents remains an open question. I study a policy shock. I report three key findings. Local revenues increase.',
            'We leave no open questions for future research.',
            'There are no remaining open questions for future research.',
            'Future research is unnecessary.',
            'Responsibility for losses remains unresolved.',
            'The historical choice of which instruments to purchase was left unresolved.',
        ]
        for text in cases:
            with self.subTest(text=text):
                self.assertIsNone(radar.detect_author_question(text, paper(), 'abstract', NOW))

    def test_future_agenda_is_not_removed_by_unrelated_prior_results(self):
        text = 'We find 54 articles in our literature review. Future research should examine social connections and administrative data.'
        result = radar.detect_author_question(text, paper(), 'deposited abstract', NOW)
        self.assertEqual(result['reviewStatus'], 'needs_review')
        self.assertEqual(result['status'], 'author_open_statement')
        self.assertEqual(result['detectionRule'], 'future_research')
        self.assertTrue(result['notGloballyVerified'])

    def test_unresolved_empirical_question_requires_an_actual_question_object(self):
        result = radar.detect_author_question('Several empirical questions remain unresolved. This is a conceptual analysis without new market data.', paper(), 'abstract', NOW)
        self.assertEqual(result['detectionRule'], 'unresolved')

    def test_excerpt_budget_and_full_abstract_are_not_published(self):
        text = 'Future research should ' + ' '.join('investigate' + str(i) for i in range(65)) + '.'
        result = radar.detect_author_question(text, paper(), 'abstract', NOW)
        self.assertLessEqual(len(radar.ENGLISH_WORD.findall(result['sourceQuote'])), 25)
        self.assertLess(len(result['sourceQuote']), len(text))
        self.assertNotIn('abstract', result)
        self.assertEqual(result['sourceLocation'], 'abstract')

    def test_no_abstract_never_generates_a_question(self):
        entry = {'DOI': '10.2139/SSRN.123', 'title': ['Economic incentives'], 'published': {'date-parts': [[2025, 4]]}}
        record, abstract = radar.crossref_record(entry, NOW)
        self.assertEqual(record['classification'], 'discovered_paper')
        self.assertFalse(record['abstractAvailable'])
        self.assertIsNone(radar.detect_author_question(abstract, record, 'abstract', NOW))
        self.assertNotIn('abstract', record)

    def test_ssrn_disciplines_are_filtered_with_explainable_matches(self):
        physics = {'DOI': '10.2139/ssrn.12', 'title': ['Vacuum quantum field symmetry'], 'abstract': 'We study proton scattering.'}
        self.assertIsNone(radar.crossref_record(physics, NOW)[0])
        economics = {**physics, 'title': ['Labor markets and wages'], 'abstract': '<jats:p>Future research can examine employment.</jats:p>'}
        record, abstract = radar.crossref_record(economics, NOW)
        self.assertIn('wages', record['matchedKeywords'])
        self.assertIn('Labor and development economics', record['domains'])
        self.assertNotIn('<', abstract)

    def test_nber_crossref_records_remain_metadata_without_abstract(self):
        record, abstract = radar.crossref_record({'DOI': '10.3386/w12345', 'title': ['Public services'], 'type': 'report'}, NOW, 'nber')
        self.assertEqual(record['sourceId'], 'nber')
        self.assertEqual(record['economicRelevance'], 'institutional_economics')
        self.assertEqual(record['evidenceAccess'], 'metadata_only')
        self.assertEqual(abstract, '')


class PublicSourceSafetyTests(unittest.TestCase):
    def test_network_urls_use_exact_official_https_hosts(self):
        for url in ['javascript:alert(1)', 'https://user:secret@api.crossref.org/works',
                    'https://:@api.crossref.org/works',
                    'https://api.crossref.org.evil.test/works', 'http://api.crossref.org/works',
                    'https://127.0.0.1/', 'https://api.crossref.org:444/works',
                    'https://api.crossref.org/works\nsecret']:
            with self.subTest(url=url):
                self.assertIsNone(radar.safe_url(url, network=True))
        self.assertEqual(radar.safe_url('https://back.nber.org/rss/new.xml#fragment', network=True), 'https://back.nber.org/rss/new.xml')
        self.assertEqual(radar.safe_url('https://doi.org/10.3386/w123#section'), 'https://doi.org/10.3386/w123')

    def test_redirect_to_arbitrary_host_is_rejected_before_request(self):
        request = radar.urllib.request.Request('https://www.nber.org/rss/new.xml')
        with self.assertRaises(radar.FetchError):
            radar._SafeRedirect().redirect_request(request, None, 302, 'Found', {}, 'https://evil.test/rss')

    def test_xml_external_entities_are_rejected(self):
        payload = b'<!DOCTYPE rss [<!ENTITY leak SYSTEM "file:///etc/passwd">]><rss><channel/></rss>'
        with self.assertRaises(ValueError):
            radar.parse_nber_rss(payload, NOW)
        with self.assertRaises(ValueError):
            radar.parse_nber_xml(payload, NOW, 10, 2024)

    def test_rss_keeps_missing_dates_and_doi_unknown(self):
        payload = b'''<rss><channel><item><title>Markets -- by Ada One and Bo Two</title><link>https://www.nber.org/papers/w12345</link><description>Future research should study repeated markets.</description></item><item><title>Unsafe</title><link>https://evil.test/paper</link></item></channel></rss>'''
        records = radar.parse_nber_rss(payload, NOW)
        self.assertEqual(len(records), 1)
        record, abstract = records[0]
        self.assertEqual(record['authors'], ['Ada One', 'Bo Two'])
        self.assertEqual(record['title'], 'Markets')
        self.assertIsNone(record['year'])
        self.assertEqual(record['publishedAt'], '')
        self.assertNotIn('doi', record)
        self.assertIn('Future research', abstract)

    def test_forbidden_status_stops_other_ssrn_queries(self):
        client = QueueClient(radar.FetchError('Official endpoint returned HTTP 403'))
        source = {'id': 'ssrn', 'name': 'SSRN', 'mode': 'metadata_fallback',
                  'api': 'https://api.crossref.org/prefixes/10.2139/works', 'queries': ['economics', 'finance']}
        records, questions, state = radar.fetch_source(source, client, NOW, 600)
        self.assertEqual(len(client.calls), 1)
        self.assertEqual(state['status'], 'error')
        self.assertEqual((records, questions), ([], []))
        self.assertIn('403', state['error'])

    def test_native_failure_and_independent_nber_fallback_are_both_visible(self):
        fixture = json.dumps({'message': {'items': [{'DOI': '10.3386/w12345', 'title': ['Public services']}], 'total-results': 100}}).encode()
        client = QueueClient(radar.FetchError('Official endpoint returned HTTP 504'), fixture)
        source = {'id': 'nber', 'name': 'NBER', 'mode': 'native_rss', 'rss': 'https://www.nber.org/rss/new.xml',
                  'fallbackApi': 'https://api.crossref.org/prefixes/10.3386/works'}
        records, questions, state = radar.fetch_source(source, client, NOW, 600)
        self.assertEqual(len(records), 1)
        self.assertEqual(questions, [])
        self.assertEqual(state['status'], 'partial')
        self.assertEqual(state['mode'], 'metadata_fallback')
        self.assertIn('504', state['error'])
        self.assertEqual(state['lastSuccessfulAt'], NOW)
        self.assertFalse(state['abstractAvailable'])

    def test_explicit_bootstrap_omits_incremental_window_without_faking_prior_success(self):
        source = {'id': 'ssrn', 'name': 'SSRN', 'mode': 'metadata_fallback',
                  'api': 'https://api.crossref.org/prefixes/10.2139/works', 'queries': ['economics']}
        empty = json.dumps({'message': {'items': []}}).encode()
        incremental, bootstrap = QueueClient(empty), QueueClient(empty)
        old = {'lastSuccessfulAt': EARLIER}
        radar.fetch_source(source, incremental, NOW, 100, old_status=old)
        radar.fetch_source(source, bootstrap, NOW, 100, old_status=old, incremental=False)
        self.assertIn('filter=', incremental.calls[0])
        self.assertNotIn('filter=', bootstrap.calls[0])
        self.assertEqual(old['lastSuccessfulAt'], EARLIER)


class MergeAndEditorialTests(unittest.TestCase):
    def test_doi_and_url_duplicates_keep_first_discovery_and_remap_questions(self):
        old = paper('url:old', doi=None)
        fresh = paper(lastSeenAt=NOW, discoveredAt=NOW, title='Updated title')
        merged = radar.merge_radar({'papers': [old]}, [fresh], [question()], [], NOW)
        self.assertEqual(len(merged['papers']), 1)
        self.assertEqual(merged['papers'][0]['discoveredAt'], EARLIER)
        self.assertEqual(merged['papers'][0]['lastSeenAt'], NOW)
        self.assertEqual(merged['questions'][0]['paperId'], 'url:old')

    def test_failure_preserves_history_and_success_time(self):
        existing = {'papers': [paper()], 'questions': [question()], 'lastSuccessfulAt': EARLIER,
                    'sourceStatuses': [{'id': 'ssrn', 'status': 'ok', 'lastSuccessfulAt': EARLIER}]}
        failure = {'id': 'ssrn', 'status': 'error', 'lastSuccessfulAt': EARLIER, 'errors': ['HTTP 503'], 'error': 'HTTP 503'}
        merged = radar.merge_radar(existing, [], [], [failure], NOW)
        self.assertEqual(merged['counts']['papers'], 1)
        self.assertEqual(merged['counts']['authorOpenStatements'], 1)
        self.assertEqual(merged['papers'][0]['lastSeenAt'], EARLIER)
        self.assertEqual(merged['lastSuccessfulAt'], EARLIER)
        self.assertEqual(merged['sourceStatuses'][0]['status'], 'error')
        self.assertEqual(merged['sourceFailures'][0]['sourceId'], 'ssrn')

    def test_exclusion_survives_repeated_automatic_discovery_but_keeps_paper(self):
        record = question()
        curated = {'excludedQuestions': [{'id': record['id'], 'reason': 'The author answers this motivation.',
                                         'reviewedAt': NOW, 'evidenceUrl': record['sourceUrl']}]}
        first = radar.merge_radar({'papers': [paper()], 'questions': [record]}, [], [], [], NOW, curated)
        second = radar.merge_radar(first, [paper(lastSeenAt=NOW)], [record], [], NOW)
        self.assertEqual(second['questions'], [])
        self.assertEqual(len(second['papers']), 1)
        self.assertEqual(second['counts']['excludedQuestions'], 1)
        self.assertEqual(second['exclusions'][0]['reason'], 'The author answers this motivation.')

    def test_missing_doi_curated_parents_have_distinct_ids_and_quotes(self):
        records = []
        for index in range(2):
            records.append(question('curated-' + str(index), paperId='doi:',
                                    sourceUrl=f'https://papers.ssrn.com/sol3/papers.cfm?abstract_id={index + 100}',
                                    parent={'title': 'Distinct paper ' + str(index), 'doi': ''}))
        merged = radar.merge_radar({}, [], [], [], NOW, {'questions': records})
        self.assertEqual(len({p['id'] for p in merged['papers']}), 2)
        self.assertNotIn('doi:', {p['id'] for p in merged['papers']})
        self.assertTrue(all(q['sourceQuote'] for q in merged['questions']))
        self.assertTrue(all(q['reviewStatus'] == 'needs_review' for q in merged['questions']))

    def test_editorial_review_is_preserved_against_automatic_refresh(self):
        reviewed = question(reviewStatus='source_checked', reviewedBy='Source editor', toolIds=['fixed-point'])
        original = {'papers': [paper()], 'questions': [reviewed]}
        merged = radar.merge_radar(original, [paper(lastSeenAt=NOW)], [question(lastSeenAt=NOW)], [], NOW)
        self.assertEqual(merged['questions'][0]['reviewStatus'], 'source_checked')
        self.assertEqual(merged['questions'][0]['toolIds'], ['fixed-point'])
        self.assertEqual(merged['questions'][0]['lastSeenAt'], NOW)

    def test_merge_only_does_not_claim_source_refresh(self):
        status = [{'id': 'nber', 'status': 'error', 'error': 'HTTP 504'}]
        failures = [{'sourceId': 'nber', 'at': EARLIER}]
        existing = {'sourceStatuses': status, 'sourceFailures': failures, 'lastSuccessfulAt': EARLIER}
        merged = radar.merge_radar(existing, [], [], [], NOW, {'questions': [question()]}, merge_only=True)
        self.assertEqual(merged['sourceStatuses'], status)
        self.assertEqual(merged['sourceFailures'], failures)
        self.assertEqual(merged['lastSuccessfulAt'], EARLIER)
        self.assertEqual(merged['counts']['curatedQuestions'], 1)

    def test_a_paper_has_one_total_quote_budget_and_no_nested_fulltext(self):
        records = [question('a', sourceQuote=' '.join(['research'] * 40)), question('b', sourceQuote='A different short excerpt.')]
        private = paper(abstract='FULL ABSTRACT', evidence={'rawText': 'FULL PAPER', 'sourceUrl': 'https://doi.org/10.2139/ssrn.123'})
        merged = radar.merge_radar({}, [private], records, [], NOW)
        self.assertLessEqual(sum(len(radar.ENGLISH_WORD.findall(q.get('sourceQuote', ''))) for q in merged['questions']), 25)
        self.assertEqual(merged['questions'][1]['evidenceRef'], 'a')
        self.assertNotIn('FULL ABSTRACT', json.dumps(merged))
        self.assertNotIn('FULL PAPER', json.dumps(merged))

    def test_self_test_mode_never_networks_or_modifies_the_output(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'data.json'
            original = '{"sentinel":true}'
            path.write_text(original)
            with patch.object(radar, 'NetworkClient', side_effect=AssertionError('network')), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(radar.main(['--no-network-self-test', '--output', str(path)]), 0)
            self.assertEqual(path.read_text(), original)


if __name__ == '__main__':
    unittest.main()
