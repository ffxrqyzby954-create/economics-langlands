#!/usr/bin/env python3
"""Refresh bounded, public metadata and author-stated research-direction candidates.

No publisher full text is downloaded, no remote code is executed, and a discovered
paper is never counted as an open question without explicit unresolved/future-work
wording. Public output excludes complete abstracts. This module is standard-library
only so the same reviewed code runs locally and in the scheduled GitHub workflow.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import hashlib
from html import unescape
from html.parser import HTMLParser
import io
import json
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
USER_AGENT = 'EconomicsLanglandsRadar/1.0 (+https://github.com/ffxrqyzby954-create/economics-langlands)'
NETWORK_HOSTS = {'www.nber.org', 'nber.org', 'back.nber.org', 'data.nber.org', 'api.crossref.org'}
ENGLISH_WORD = re.compile(r"\b[A-Za-z]+(?:['’][A-Za-z]+)?\b")
FORBIDDEN_PUBLIC_FIELDS = {'abstract', 'rawAbstract', 'fullText', 'rawText', 'rawMetadata', 'html', 'pdfText'}
SCHEDULE = {'cron': '17 23 * * *', 'timezone': 'UTC', 'displayTimezone': 'Asia/Seoul',
            'displayTime': '08:17 KST', 'workflow': 'update-radar.yml'}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def safe_url(value: object, network: bool = False) -> str | None:
    """Credentials, controls, arbitrary network hosts and insecure fetches fail closed."""
    if not isinstance(value, str) or re.search(r'[\x00-\x20\x7f]', value.strip()):
        return None
    try:
        url = urllib.parse.urlsplit(value.strip())
        port = url.port
    except (ValueError, TypeError):
        return None
    if url.scheme not in ('https', 'http') or not url.hostname or url.username is not None or url.password is not None:
        return None
    if network and (url.scheme != 'https' or url.hostname.lower() not in NETWORK_HOSTS or port not in (None, 443)):
        return None
    if not network and port not in (None, 80, 443):
        return None
    return urllib.parse.urlunsplit((url.scheme, url.netloc, url.path, url.query, ''))


def normalize_doi(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    doi = re.sub(r'^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)', '', value.strip(), flags=re.I)
    doi = urllib.parse.unquote(doi).lower().strip()
    return doi if re.fullmatch(r'10\.\d{4,9}/[^\s<>"?#]+', doi) else None


def paper_key(record: dict) -> str:
    doi = normalize_doi(record.get('doi') or record.get('DOI'))
    if doi:
        return 'doi:' + doi
    url = safe_url(record.get('sourceUrl') or record.get('url') or '')
    if url:
        return 'url:' + hashlib.sha256(url.encode()).hexdigest()[:20]
    identifier = str(record.get('id') or '').strip()
    if identifier:
        return identifier
    return 'title:' + hashlib.sha256(str(record.get('title', '')).strip().lower().encode()).hexdigest()[:20]


class _TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.ignored = 0

    def handle_starttag(self, tag, attrs):
        if tag.lower() in ('script', 'style'):
            self.ignored += 1
        elif tag.lower() in ('p', 'br', 'div', 'section'):
            self.parts.append(' ')

    def handle_endtag(self, tag):
        if tag.lower() in ('script', 'style') and self.ignored:
            self.ignored -= 1
        elif tag.lower() in ('p', 'div', 'section'):
            self.parts.append(' ')

    def handle_data(self, data):
        if not self.ignored:
            self.parts.append(data)


def plain_text(value: object) -> str:
    if not isinstance(value, str):
        return ''
    parser = _TextOnly()
    parser.feed(value)
    return re.sub(r'\s+', ' ', unescape(''.join(parser.parts))).strip()


def quote_excerpt(text: str, focus: int = 0, limit: int = 25) -> str:
    """One contiguous excerpt, at most 25 English words (hyphens count separately)."""
    words = list(ENGLISH_WORD.finditer(text))
    if len(words) <= limit:
        return text.strip()[:600]
    nearest = next((i for i, word in enumerate(words) if word.end() >= focus), 0)
    first = max(0, min(nearest - 9, len(words) - limit))
    last = first + limit - 1
    start = 0 if first == 0 else words[first].start()
    end = len(text) if last == len(words) - 1 else words[last].end()
    excerpt = text[start:end].strip()
    if len(excerpt) > 600:
        excerpt = excerpt[:600].rsplit(' ', 1)[0]
        end = start + len(excerpt)
    return ('…' if start else '') + excerpt + ('…' if end < len(text) else '')


RESOLVED = re.compile(
    r'\b(?:we|I|this\s+(?:paper|study|article|work))\s+(?:(?:fully|partially|also|now|here|therefore|directly)\s+){0,3}'
    r'(?:resolve[sd]?|solve[sd]?|address(?:es|ed)?|answer[sed]*|settle[sd]?)\b'
    r'|\b(?:question|problem|puzzle|issue)\b.{0,70}\b(?:is|was|has\s+been)\s+(?:resolved|solved|answered|settled)\b', re.I)
NEGATED = re.compile(r'\bleave\s+(?:no\b|nothing\b)|\bno\s+(?:remaining\s+)?(?:open\s+)?(?:questions?|problems?)\b|\bno\s+longer\b.{0,30}\b(?:open|unresolved)\b|\bfuture\s+(?:research|work)\s+(?:is|would\s+be)\s+(?:unnecessary|not\s+needed)\b', re.I)
RESULT_CLAIM = re.compile(r'\b(?:we|I)\s+(?:(?:also|then|therefore)\s+)?(?:show|find|report|demonstrate|establish|characterize|quantify|estimate)\b|\b(?:our|these|the)\s+(?:results|findings)\s+(?:show|demonstrate|establish|reveal)\b', re.I)
OPEN_PATTERNS = [
    ('remaining_open_question', re.compile(r'\b(?:remains?|remain)\s+(?:an?\s+)?(?:important\s+|largely\s+|interesting\s+)?(?:open|unresolved)\s+(?:question|problem|issue)\b', re.I)),
    ('left_for_future_work', re.compile(r'\b(?:we\s+)?leave\b.{0,170}\b(?:future\s+(?:research|work)|further\s+(?:research|work))\b', re.I)),
    ('future_research', re.compile(r'\bfuture\s+(?:research|work)\b', re.I)),
    ('unresolved', re.compile(r'\bunresolved\b', re.I)),
]


def detect_author_question(text: str, paper: dict, location: str, now: str) -> dict | None:
    text = plain_text(text)
    if not text:
        return None
    sentences = [part.strip() for part in re.split(r'(?<=[.!?])\s+', text) if part.strip()]
    for rule, pattern in OPEN_PATTERNS:
        for i, sentence in enumerate(sentences):
            match = pattern.search(sentence)
            if not match or RESOLVED.search(sentence) or NEGATED.search(sentence):
                continue
            # A question in the introduction followed by "we solve/address it" is
            # a description of this paper's accomplishment, not an open question.
            if i + 1 < len(sentences) and RESOLVED.search(sentences[i + 1]):
                continue
            if rule == 'remaining_open_question' and any(RESULT_CLAIM.search(later) for later in sentences[i + 1:]):
                continue
            if rule == 'unresolved':
                if RESOLVED.search(text):
                    continue
                if not re.search(r'\b(?:questions?|problems?|issues?|challenges?|puzzles?|whether)\b.{0,90}\b(?:remains?|remain|still)\b.{0,35}\bunresolved\b', sentence, re.I):
                    continue
            if rule == 'future_research' and re.search(r'\b(?:no|not)\s+(?:need\s+for\s+)?future\s+(?:research|work)\b', sentence, re.I):
                continue
            quote = quote_excerpt(sentence, match.start())
            identifier = 'question:' + hashlib.sha256((paper['id'] + '\n' + quote.lower()).encode()).hexdigest()[:20]
            return {
                'id': identifier, 'paperId': paper['id'], 'sourceId': paper['sourceId'],
                'title': 'Future direction identified by the authors',
                'statement': 'The public abstract identifies future work. Check its precise objects, assumptions, and goals and review subsequent literature.',
                'status': 'author_open_statement', 'classification': 'explicit_author_question',
                'origin': 'automatic', 'reviewStatus': 'needs_review',
                'sourceUrl': paper['sourceUrl'], 'sourceQuote': quote, 'sourceLocation': location,
                'evidenceAccess': 'official_abstract', 'quotedWords': len(ENGLISH_WORD.findall(quote)),
                'detectionRule': rule, 'domains': paper.get('domains', []), 'toolIds': [],
                'discoveredAt': now, 'lastSeenAt': now, 'authorClaimOnly': True, 'notGloballyVerified': True,
            }
    return None


DOMAIN_PATTERNS = {
    'Macroeconomics and public economics': [r'economics?', r'econometr(?:ic|ics|y)', r'macroeconomic\w*', r'econom(?:y|ies)', r'monetary', r'fiscal', r'inflation', r'taxation', r'income inequality', r'public policy'],
    'Financial economics': [r'financ(?:e|ial)', r'asset pricing', r'portfolio', r'bond markets?', r'stock markets?', r'banking', r'credit markets?', r'investors?', r'hedging'],
    'Microeconomics and market design': [r'microeconomic\w*', r'mechanism design', r'auctions?', r'incentive compatib\w*', r'game theor\w*', r'bayesian persuasion', r'market design', r'industrial organization'],
    'Labor and development economics': [r'labo[u]?r economics?', r'labo[u]?r markets?', r'wages?', r'employment', r'development economics?', r'international trade', r'poverty'],
    'Econometrics and causal inference': [r'causal inference', r'causal identification', r'treatment effects?', r'instrumental variables?', r'difference.in.differences', r'regression discontinuity', r'partial identification'],
}


def economic_relevance(title: str, abstract: str = '', subjects: list | None = None) -> dict:
    text = ' '.join([title, abstract, *[str(x) for x in subjects or []]]).lower()
    matched, domains = [], []
    for domain, patterns in DOMAIN_PATTERNS.items():
        hits = [match.group(0) for pattern in patterns for match in re.finditer(r'\b(?:' + pattern + r')\b', text, re.I)]
        if hits:
            domains.append(domain)
            matched.extend(hits)
    return {'relevant': bool(matched), 'domains': domains, 'matchedKeywords': sorted(set(matched))[:30],
            'economicRelevance': 'method_keyword_candidate' if domains == ['Econometrics and causal inference'] else 'economic_keyword_candidate' if matched else 'unclassified'}


def _date_from_parts(value: dict | None) -> str:
    parts = (value or {}).get('date-parts', [[]])[0]
    if not parts:
        return ''
    try:
        return datetime(int(parts[0]), int(parts[1]) if len(parts) > 1 else 1,
                        int(parts[2]) if len(parts) > 2 else 1).date().isoformat()
    except (ValueError, TypeError, IndexError):
        return ''


def crossref_record(item: dict, now: str, source_id: str = 'ssrn') -> tuple[dict | None, str]:
    doi = normalize_doi(item.get('DOI'))
    title = plain_text((item.get('title') or [''])[0])
    abstract = plain_text(item.get('abstract', ''))
    prefix = '10.3386/' if source_id == 'nber' else '10.2139/'
    if not doi or not doi.startswith(prefix) or not title:
        return None, ''
    relevance = economic_relevance(title, abstract, item.get('subject') or [])
    if source_id != 'nber' and not relevance['relevant']:
        return None, abstract
    published = _date_from_parts(item.get('published')) or _date_from_parts(item.get('issued'))
    paper = {
        'id': 'doi:' + doi, 'doi': doi, 'title': title,
        'authors': [' '.join(str(author.get(key, '')).strip() for key in ('given', 'family')).strip() or str(author.get('name', '')) for author in item.get('author', [])],
        'year': int(published[:4]) if published else None, 'publishedAt': published,
        'sourceId': source_id, 'sourceName': ('NBER' if source_id == 'nber' else 'SSRN') + ' (Crossref metadata)',
        'sourceUrl': 'https://doi.org/' + urllib.parse.quote(doi, safe='/():;._-'),
        'metadataUrl': 'https://api.crossref.org/works/' + urllib.parse.quote(doi, safe=''),
        'classification': 'discovered_paper', 'abstractAvailable': bool(abstract),
        'evidenceAccess': 'abstract_examined' if abstract else 'metadata_only',
        'domains': relevance['domains'] or (['Economics (NBER)'] if source_id == 'nber' else []),
        'matchedKeywords': relevance['matchedKeywords'],
        'economicRelevance': 'institutional_economics' if source_id == 'nber' else relevance['economicRelevance'], 'relevanceRuleVersion': '1.0.0',
        'discoveredAt': now, 'lastSeenAt': now,
    }
    return paper, abstract


def _xml(payload: bytes) -> ET.Element:
    if re.search(br'<!\s*(?:DOCTYPE|ENTITY)\b', payload, re.I):
        raise ValueError('DTD/entity declarations are not accepted in public feeds.')
    return ET.fromstring(payload)


def parse_nber_rss(payload: bytes, now: str) -> list[tuple[dict, str]]:
    root = _xml(payload)
    if root.tag.split('}')[-1] != 'rss':
        raise ValueError('The NBER endpoint did not return an RSS document.')
    records = []
    for item in root.findall('./channel/item'):
        title = plain_text(item.findtext('title', ''))
        source = safe_url(item.findtext('link', ''), network=True)
        if not source or not title:
            continue
        parts = re.split(r'\s+--\s+by\s+', title, maxsplit=1, flags=re.I)
        title, authors = parts[0], []
        if len(parts) == 2:
            authors = [x.strip() for x in re.split(r',\s*|\s+and\s+', parts[1]) if x.strip()]
        published = ''
        try:
            published = parsedate_to_datetime(item.findtext('pubDate', '')).date().isoformat()
        except (ValueError, TypeError, AttributeError):
            pass
        abstract = plain_text(item.findtext('description', ''))
        relevance = economic_relevance(title, abstract)
        paper = {'title': title, 'authors': authors, 'sourceId': 'nber', 'sourceName': 'NBER',
                 'sourceUrl': source, 'metadataUrl': 'https://www.nber.org/rss/new.xml',
                 'publishedAt': published, 'year': int(published[:4]) if published else None,
                 'classification': 'discovered_paper', 'abstractAvailable': bool(abstract),
                 'evidenceAccess': 'abstract_examined' if abstract else 'metadata_only',
                 'domains': relevance['domains'] or ['Economics (NBER)'],
                 'matchedKeywords': relevance['matchedKeywords'], 'economicRelevance': 'institutional_economics',
                 'discoveredAt': now, 'lastSeenAt': now}
        # The RSS does not supply a DOI. Preserve its official URL instead of
        # inventing one from the working-paper number.
        paper['id'] = paper_key(paper)
        records.append((paper, abstract))
    return records


def parse_nber_xml(payload: bytes, now: str, limit: int, min_year: int) -> list[tuple[dict, str]]:
    if re.search(br'<!\s*(?:DOCTYPE|ENTITY)\b', payload, re.I):
        raise ValueError('DTD/entity declarations are not accepted.')
    records = []
    for _, element in ET.iterparse(io.BytesIO(payload), events=('end',)):
        if element.tag != 'article':
            continue
        meta = element.find('./front/article-meta')
        if meta is None:
            element.clear()
            continue
        year_text = meta.findtext('pub-date/year', '')
        year = int(year_text) if year_text.isdigit() else None
        identifier = meta.findtext('article-id', '')
        title = plain_text(''.join(meta.find('title-group/article-title').itertext())) if meta.find('title-group/article-title') is not None else ''
        if year and year >= min_year and re.fullmatch(r'w\d+', identifier) and title:
            abstract_element = meta.find('abstract')
            abstract = plain_text(' '.join(abstract_element.itertext())) if abstract_element is not None else ''
            source = 'https://www.nber.org/papers/' + identifier
            authors = [' '.join((author.findtext('given-names', ''), author.findtext('surname', ''))).strip() for author in meta.findall('contrib-group/contrib/name')]
            month = meta.findtext('pub-date/month', '1')
            relevance = economic_relevance(title, abstract)
            paper = {'id': paper_key({'sourceUrl': source}), 'title': title, 'authors': authors,
                     'year': year, 'publishedAt': f'{year}-{int(month or 1):02d}-01',
                     'sourceId': 'nber', 'sourceName': 'NBER', 'sourceUrl': source,
                     'metadataUrl': 'https://www.nber.org/wwpinfo/googleXML_w.xml',
                     'classification': 'discovered_paper', 'abstractAvailable': bool(abstract),
                     'evidenceAccess': 'abstract_examined' if abstract else 'metadata_only',
                     'domains': relevance['domains'] or ['Economics (NBER)'],
                     'matchedKeywords': relevance['matchedKeywords'], 'economicRelevance': 'institutional_economics',
                     'discoveredAt': now, 'lastSeenAt': now}
            records.append((paper, abstract))
            if len(records) > limit * 2:
                records = sorted(records, key=lambda x: (x[0]['publishedAt'], x[0]['sourceUrl']), reverse=True)[:limit]
        element.clear()
    return sorted(records, key=lambda x: (x[0]['publishedAt'], x[0]['sourceUrl']), reverse=True)[:limit]


class FetchError(RuntimeError):
    pass


class _SafeRedirect(urllib.request.HTTPRedirectHandler):
    def __init__(self, guard=None):
        super().__init__()
        self.guard = guard

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not safe_url(newurl, network=True):
            raise FetchError('Refused a redirect outside the allowlisted official HTTPS sources.')
        if self.guard and urllib.parse.urlsplit(newurl).path != '/robots.txt':
            self.guard(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class NetworkClient:
    def __init__(self, total_timeout: float = 180, delay: float = 5, request_timeout: float = 15):
        self.deadline = time.monotonic() + total_timeout
        self.delay, self.request_timeout = max(5, delay), min(15, request_timeout)
        self.last_request = 0.0
        self.opener = urllib.request.build_opener(_SafeRedirect(self._ensure_robots))
        self.robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}

    def _read(self, url: str, max_bytes: int) -> bytes:
        if not safe_url(url, network=True):
            raise FetchError('Refused a nonofficial or unsafe network URL.')
        wait = max(0, self.last_request + self.delay - time.monotonic())
        if time.monotonic() + wait >= self.deadline:
            raise FetchError('The total network time budget was reached.')
        if wait:
            time.sleep(wait)
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise FetchError('The total network time budget was reached.')
        self.last_request = time.monotonic()
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept-Encoding': 'identity',
                                                  'Accept': 'application/json,application/rss+xml,application/xml,text/csv,text/plain;q=0.8'})
        with self.opener.open(req, timeout=min(self.request_timeout, remaining)) as response:
            if not safe_url(response.geturl(), network=True):
                raise FetchError('Unsafe redirect destination.')
            length = response.headers.get('Content-Length')
            if length and int(length) > max_bytes:
                raise FetchError(f'Official response exceeds the {max_bytes // (1024 * 1024)} MB byte limit; not downloaded.')
            if response.headers.get('Content-Encoding', 'identity').lower() not in ('identity', ''):
                raise FetchError('Unexpected compressed response; no unbounded decompression attempted.')
            chunks, size = [], 0
            while True:
                if time.monotonic() > self.deadline:
                    raise FetchError('The total network time budget was reached.')
                chunk = response.read(min(131072, max_bytes + 1 - size))
                if not chunk:
                    return b''.join(chunks)
                chunks.append(chunk)
                size += len(chunk)
                if size > max_bytes:
                    raise FetchError('Response exceeded the configured byte limit; partial data was discarded.')

    def _ensure_robots(self, url: str):
        validated = safe_url(url, network=True)
        if not validated:
            raise FetchError('Refused a nonofficial or unsafe network URL.')
        parsed = urllib.parse.urlsplit(validated)
        origin = f'{parsed.scheme}://{parsed.netloc}'
        if origin not in self.robots:
            try:
                robots_text = self._read(origin + '/robots.txt', 512 * 1024).decode('utf-8', 'replace')
                robot = urllib.robotparser.RobotFileParser(origin + '/robots.txt')
                robot.parse(robots_text.splitlines())
                self.robots[origin] = robot
                crawl_delay = robot.crawl_delay('EconomicsLanglandsRadar')
                if crawl_delay:
                    self.delay = max(self.delay, crawl_delay)
            except urllib.error.HTTPError as error:
                if error.code in (404, 410):
                    self.robots[origin] = None
                else:
                    raise FetchError(f'robots.txt returned HTTP {error.code}; source not accessed.') from error
        robot = self.robots[origin]
        if robot and not robot.can_fetch('EconomicsLanglandsRadar', validated):
            raise FetchError('The source robots.txt disallows this endpoint.')

    def fetch(self, url: str, max_bytes: int = 8 * 1024 * 1024) -> bytes:
        validated = safe_url(url, network=True)
        if not validated:
            raise FetchError('Refused a nonofficial or unsafe network URL.')
        self._ensure_robots(validated)
        try:
            return self._read(validated, max_bytes)
        except urllib.error.HTTPError as error:
            raise FetchError(f'Official endpoint returned HTTP {error.code}; no retry or access workaround attempted.') from error


def _source_state(source: dict, now: str, old: dict | None = None) -> dict:
    return {'id': source['id'], 'name': source['name'], 'status': 'error', 'mode': source['mode'],
            'checkedAt': now, 'lastSuccessfulAt': (old or {}).get('lastSuccessfulAt'),
            'retrieved': 0, 'papersSeen': 0, 'economicsRelevant': 0, 'questionsExtracted': 0,
            'abstractAvailable': False, 'abstractAvailableCount': 0, 'endpointsUsed': [],
            'message': '', 'errors': []}


def fetch_source(source: dict, client: NetworkClient, now: str, max_papers: int,
                 nber_backfill: int = 0, backfill_years: int = 3, old_status: dict | None = None,
                 incremental: bool = True) -> tuple[list, list, dict]:
    state = _source_state(source, now, old_status)
    records: list[tuple[dict, str, str]] = []
    successes = 0
    if source['id'] == 'nber':
        try:
            pairs = parse_nber_rss(client.fetch(source['rss']), now)[:max_papers]
            records.extend((paper, abstract, 'NBER official RSS description') for paper, abstract in pairs)
            state['retrieved'] += len(pairs)
            state['endpointsUsed'].append(source['rss'])
            successes += 1
        except Exception as error:
            state['errors'].append(str(error)[:350])
        if nber_backfill:
            try:
                payload = client.fetch(source['bibliographyXml'], 128 * 1024 * 1024)
                minimum = datetime.now(timezone.utc).year - backfill_years
                pairs = parse_nber_xml(payload, now, min(nber_backfill, max_papers), minimum)
                records.extend((paper, abstract, 'NBER official bibliographic XML abstract') for paper, abstract in pairs)
                state['retrieved'] += len(pairs)
                state['endpointsUsed'].append(source['bibliographyXml'])
                successes += 1
                state['backfill'] = {'mode': 'official_bibliographic_xml', 'minimumYear': minimum, 'retained': len(pairs)}
                if source['rss'] not in state['endpointsUsed']:
                    state['mode'] = 'official_bibliographic_xml'
            except Exception as error:
                state['errors'].append('Backfill: ' + str(error)[:330])
        # Crossref is an independent, public metadata registry. Use its NBER
        # registrations for the initial bounded index, or when the native feed
        # cannot be read. A failed NBER request remains visible as partial status.
        if source.get('fallbackApi') and (not successes or not (old_status or {}).get('lastSuccessfulAt')):
            cursor = '*'
            while state['retrieved'] < max_papers:
                size = min(100, max_papers - state['retrieved'])
                params = {'rows': size, 'cursor': cursor, 'sort': 'created', 'order': 'desc'}
                if incremental and old_status and old_status.get('lastSuccessfulAt'):
                    try:
                        since = datetime.fromisoformat(old_status['lastSuccessfulAt'].replace('Z', '+00:00')) - timedelta(days=3)
                        params['filter'] = f'from-index-date:{since.date()},until-index-date:{now[:10]}'
                    except (TypeError, ValueError):
                        pass
                try:
                    payload = json.loads(client.fetch(source['fallbackApi'] + '?' + urllib.parse.urlencode(params)))
                    message = payload.get('message', {})
                    items = message.get('items')
                    if not isinstance(items, list):
                        raise ValueError('Crossref NBER did not return a works array.')
                    state['retrieved'] += len(items)
                    state['endpointsUsed'].append(source['fallbackApi'])
                    state['mode'] = 'metadata_fallback'
                    state['fallbackProvider'] = 'Crossref NBER registrations'
                    state['fallbackReason'] = 'Native feed unavailable' if state['errors'] else 'Initial bounded metadata backfill'
                    state['prefixRegistryTotal'] = message.get('total-results')
                    successes += 1
                    for item in items:
                        paper, abstract = crossref_record(item, now, 'nber')
                        if paper:
                            records.append((paper, abstract, 'Crossref NBER deposited abstract; not full-text review'))
                    next_cursor = message.get('next-cursor')
                    if len(items) < size or not next_cursor or next_cursor == cursor:
                        break
                    cursor = next_cursor
                except Exception as error:
                    state['errors'].append('Crossref metadata fallback: ' + str(error)[:300])
                    break
    elif source['id'] == 'ssrn':
        # The public prefix includes many disciplines. Query several economics
        # themes, then retain only explicit title/abstract keyword matches.
        queries = source.get('queries', ['economics', 'finance'])
        per_query = max(1, (max_papers + len(queries) - 1) // len(queries))
        stop_source = False
        for query in queries:
            cursor, retrieved_for_query = '*', 0
            while retrieved_for_query < per_query and state['retrieved'] < max_papers:
                size = min(100, per_query - retrieved_for_query, max_papers - state['retrieved'])
                params = {'rows': size, 'cursor': cursor, 'query.bibliographic': query, 'sort': 'created', 'order': 'desc'}
                if incremental and old_status and old_status.get('lastSuccessfulAt'):
                    try:
                        since = datetime.fromisoformat(old_status['lastSuccessfulAt'].replace('Z', '+00:00')) - timedelta(days=3)
                        until = datetime.fromisoformat(now.replace('Z', '+00:00'))
                        params['filter'] = f'from-index-date:{since.date()},until-index-date:{until.date()}'
                    except (TypeError, ValueError):
                        pass
                endpoint = source['api'] + '?' + urllib.parse.urlencode(params)
                try:
                    payload = json.loads(client.fetch(endpoint))
                    message = payload.get('message', {})
                    items = message.get('items')
                    if not isinstance(items, list):
                        raise ValueError('Crossref did not return a works array.')
                    state['retrieved'] += len(items)
                    retrieved_for_query += len(items)
                    state['endpointsUsed'].append(source['api'] + '?query.bibliographic=' + urllib.parse.quote(query))
                    state.setdefault('queryResultCounts', {})[query] = message.get('total-results')
                    successes += 1
                    for item in items:
                        paper, abstract = crossref_record(item, now)
                        if paper:
                            records.append((paper, abstract, 'Crossref deposited abstract; not full-text review'))
                    next_cursor = message.get('next-cursor')
                    if len(items) < size or not next_cursor or next_cursor == cursor:
                        break
                    cursor = next_cursor
                except Exception as error:
                    state['errors'].append(str(error)[:350])
                    # Do not hammer another query after access refusal/rate limit.
                    stop_source = True
                    break
            if stop_source or state['retrieved'] >= max_papers:
                break
    seen, papers, questions = set(), [], []
    for paper, abstract, location in records:
        if paper['id'] in seen:
            continue
        seen.add(paper['id'])
        papers.append(paper)
        if abstract:
            state['abstractAvailableCount'] += 1
        question = detect_author_question(abstract, paper, location, now)
        if question:
            questions.append(question)
    state.update(papersSeen=len(papers), economicsRelevant=len(papers), questionsExtracted=len(questions),
                 abstractAvailable=bool(state['abstractAvailableCount']))
    state['endpointsUsed'] = list(dict.fromkeys(state['endpointsUsed']))
    if successes:
        state['status'] = 'partial' if state['errors'] else 'ok'
        state['lastSuccessfulAt'] = now
        state['message'] = f'Fetched {state["retrieved"]} metadata records; retained {len(papers)} economics/method candidates; detected {len(questions)} author-stated directions requiring review.'
    else:
        state['message'] = 'The source could not be refreshed. Previously stored records were retained.'
    if state['errors']:
        state['error'] = '; '.join(state['errors'])
    return papers, questions, state


def _public_copy(record: dict) -> dict:
    def clean(value):
        if isinstance(value, dict):
            return {key: clean(child) for key, child in value.items() if key not in FORBIDDEN_PUBLIC_FIELDS}
        if isinstance(value, list):
            return [clean(child) for child in value]
        return value
    return clean(record)


def _curated_paper(question: dict, now: str) -> dict:
    parent = question.get('parent') if isinstance(question.get('parent'), dict) else {}
    url = safe_url(parent.get('sourceUrl') or question.get('sourceUrl') or '')
    paper = {'id': question.get('paperId') or parent.get('id'),
             'doi': normalize_doi(parent.get('doi') or question.get('doi')),
             'title': parent.get('title') or question.get('paperTitle') or question.get('title') or 'Curated source',
             'authors': parent.get('authors') or question.get('authors') or [],
             'year': parent.get('year') or question.get('year'), 'publishedAt': parent.get('publishedAt', ''),
             'sourceId': parent.get('sourceId') or question.get('sourceId') or 'curated',
             'sourceName': parent.get('sourceName') or question.get('sourceName') or 'Curated source',
             'sourceUrl': url or '', 'classification': 'discovered_paper',
             'abstractAvailable': False, 'evidenceAccess': 'curated_source',
             'domains': parent.get('domains') or question.get('domains') or [],
             'discoveredAt': question.get('discoveredAt') or now, 'lastSeenAt': now,
             'origin': 'curated_seed'}
    preferred_id = str(question.get('paperId') or parent.get('id') or '')
    if preferred_id.startswith('doi:') and not normalize_doi(preferred_id[4:]):
        preferred_id = ''
    paper['id'] = preferred_id or paper_key(paper)
    return paper


def merge_radar(existing: dict, incoming_papers: list, incoming_questions: list,
                source_states: list, now: str, curated: dict | None = None, merge_only: bool = False) -> dict:
    """A source failure never deletes old data or changes its lastSeen timestamps."""
    result = {**existing, 'schemaVersion': '1.0.0', 'updatedAt': now, 'schedule': SCHEDULE,
              'interpretation': 'Discovered papers are metadata records. Author-stated questions are bounded evidence candidates, not a claim that a problem remains globally unsolved today.'}
    exclusions = {}
    for item in [*existing.get('exclusions', []), *(curated or {}).get('excludedQuestions', [])]:
        if isinstance(item, dict) and item.get('id'):
            value = {key: item[key] for key in ('id', 'reason', 'reviewedAt', 'reviewedBy', 'kind', 'duplicateOf') if key in item}
            evidence_url = safe_url(item.get('evidenceUrl'))
            if evidence_url:
                value['evidenceUrl'] = evidence_url
            exclusions[str(item['id'])] = value
    result['exclusions'] = list(exclusions.values())
    papers_by_key, aliases, url_to_key = {}, {}, {}
    protected = {'reviewStatus', 'reviewedBy', 'reviewedAt', 'editorNotes', 'status', 'toolIds', 'researchTask', 'acceptance'}
    for paper in [*existing.get('papers', []), *incoming_papers]:
        if not isinstance(paper, dict):
            continue
        paper = _public_copy(paper)
        key = paper_key(paper)
        url = safe_url(paper.get('sourceUrl') or '')
        key = url_to_key.get(url, key) if url else key
        old = papers_by_key.get(key)
        if old:
            saved = {k: old[k] for k in protected if k in old}
            papers_by_key[key] = {**old, **paper, **saved, 'id': old['id'], 'discoveredAt': old.get('discoveredAt') or paper.get('discoveredAt') or now}
        else:
            papers_by_key[key] = {**paper, 'id': str(paper.get('id') or key)}
        aliases[str(paper.get('id') or key)] = papers_by_key[key]['id']
        if url:
            url_to_key[url] = key
    questions = {}
    for question in [*existing.get('questions', []), *incoming_questions]:
        if not isinstance(question, dict) or not question.get('id') or str(question['id']) in exclusions:
            continue
        value = _public_copy(question)
        value['paperId'] = aliases.get(str(value.get('paperId')), value.get('paperId'))
        old = questions.get(str(value['id']))
        if old:
            if old.get('origin') == 'curated_seed' or old.get('reviewStatus') not in (None, 'needs_review'):
                value = {**value, **old, 'lastSeenAt': max(str(old.get('lastSeenAt', '')), str(value.get('lastSeenAt', '')))}
            else:
                value = {**old, **value, 'discoveredAt': old.get('discoveredAt') or value.get('discoveredAt') or now}
        questions[str(value['id'])] = value
    for item in (curated or {}).get('questions', []):
        if not isinstance(item, dict) or str(item.get('id')) in exclusions:
            continue
        value = _public_copy(item)
        parent = _curated_paper(value, now)
        key = paper_key(parent)
        url = safe_url(parent.get('sourceUrl') or '')
        key = url_to_key.get(url, key) if url else key
        existing_parent = papers_by_key.get(key)
        if existing_parent:
            value['paperId'] = existing_parent['id']
        else:
            papers_by_key[key] = parent
            value['paperId'] = parent['id']
            if url:
                url_to_key[url] = key
        value.setdefault('id', 'curated:' + hashlib.sha256((value['paperId'] + str(value.get('title', ''))).encode()).hexdigest()[:20])
        previous_question = questions.get(str(value['id']), {})
        value.setdefault('sourceId', parent['sourceId'])
        value.setdefault('sourceUrl', parent['sourceUrl'])
        value.setdefault('sourceName', parent['sourceName'])
        value.setdefault('status', 'author_open_statement')
        value.setdefault('classification', 'explicit_author_question')
        value.setdefault('reviewStatus', previous_question.get('reviewStatus', 'needs_review'))
        value.setdefault('domains', previous_question.get('domains', parent.get('domains', [])))
        value.setdefault('toolIds', previous_question.get('toolIds', []))
        value.setdefault('discoveredAt', previous_question.get('discoveredAt', now))
        value.setdefault('lastSeenAt', now)
        value['origin'] = 'curated_seed'
        value['authorClaimOnly'], value['notGloballyVerified'] = True, True
        value.pop('parent', None)
        questions[str(value['id'])] = {**questions.get(str(value['id']), {}), **value}
    # One quotation budget per paper, even if multiple questions point to it.
    ordered = sorted(questions.values(), key=lambda q: (q.get('origin') != 'curated_seed', str(q.get('id'))))
    quoted_sources = {}
    for question in ordered:
        paper_id = str(question.get('paperId') or question.get('sourceUrl') or question['id'])
        quote = plain_text(question.get('sourceQuote', ''))
        if quote and paper_id in quoted_sources:
            question['sourceQuote'] = ''
            question['quotedWords'] = 0
            question['evidenceRef'] = quoted_sources[paper_id]
            question['quoteOmittedReason'] = 'Shared source: use the referenced question excerpt; the per-paper 25-word budget is not repeated.'
        elif quote:
            question['sourceQuote'] = quote_excerpt(quote)
            question['quotedWords'] = len(ENGLISH_WORD.findall(question['sourceQuote']))
            question.pop('evidenceRef', None)
            question.pop('quoteOmittedReason', None)
            quoted_sources[paper_id] = question['id']
        question.pop('abstract', None)
    result['papers'] = sorted(papers_by_key.values(), key=lambda p: (str(p.get('publishedAt') or ''), str(p.get('lastSeenAt') or ''), p['id']), reverse=True)
    result['questions'] = ordered
    if merge_only:
        result['sourceStatuses'] = existing.get('sourceStatuses', [])
        result['sourceFailures'] = existing.get('sourceFailures', [])
        result['lastSuccessfulAt'] = existing.get('lastSuccessfulAt')
    else:
        statuses = {source['id']: source for source in existing.get('sourceStatuses', []) if isinstance(source, dict) and source.get('id')}
        statuses.update({source['id']: source for source in source_states})
        result['sourceStatuses'] = list(statuses.values())
        failures = list(existing.get('sourceFailures', []))
        for state in source_states:
            if state.get('errors'):
                failures.append({'sourceId': state['id'], 'at': now, 'status': state['status'], 'message': state.get('error', '')})
        result['sourceFailures'] = failures[-50:]
        result['lastSuccessfulAt'] = now if any(state['status'] in ('ok', 'partial') for state in source_states) else existing.get('lastSuccessfulAt')
    result['counts'] = {'papers': len(result['papers']), 'authorOpenStatements': len(ordered),
                        'autoQuestions': sum(q.get('origin') == 'automatic' for q in ordered),
                        'curatedQuestions': sum(q.get('origin') == 'curated_seed' for q in ordered),
                        'metadataOnlyPapers': sum(p.get('evidenceAccess') == 'metadata_only' for p in result['papers']),
                        'excludedQuestions': len(exclusions)}
    return result


def read_json(path: Path, default: dict | None = None) -> dict:
    if not path.exists():
        return default or {}
    if path.stat().st_size > 30 * 1024 * 1024:
        raise ValueError(f'{path.name} exceeds the 30 MB local JSON limit.')
    value = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(value, dict):
        raise ValueError(f'{path.name} must contain a JSON object.')
    return value


def atomic_write(path: Path, value: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + '.tmp')
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(path)


def self_test() -> None:
    now = '2026-01-01T00:00:00Z'
    paper = {'id': 'fixture', 'sourceId': 'fixture', 'sourceUrl': 'https://example.org/paper'}
    assert detect_author_question('Whether this extends remains an open question. We resolve it in this paper.', paper, 'fixture', now) is None
    assert detect_author_question('We leave the equilibrium characterization for future research.', paper, 'fixture', now)
    assert len(ENGLISH_WORD.findall(quote_excerpt(' '.join(['word'] * 90)))) <= 25
    assert safe_url('https://name:secret@api.crossref.org/works', network=True) is None
    print('Offline fixtures passed; no network requests or output-file changes were made.')


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data/problem-radar.json')
    parser.add_argument('--registry', type=Path, default=ROOT / 'data/radar-sources.json')
    parser.add_argument('--curated', type=Path, default=ROOT / 'data/radar-curated.json')
    parser.add_argument('--sources', default='nber,ssrn', help='Comma-separated source IDs, or none for a merge-only run.')
    parser.add_argument('--max-papers', type=int, default=600, help='Maximum records examined per source in this run (old retained records are not removed).')
    parser.add_argument('--nber-backfill', type=int, default=0, help='Optional number of recent records to retain from the official NBER bibliographic XML.')
    parser.add_argument('--backfill-years', type=int, default=3)
    parser.add_argument('--backfill', action='store_true', help='One-time Crossref bootstrap without the incremental date window; still subject to all count/time limits.')
    parser.add_argument('--timeout', type=float, default=180, help='Total network budget in seconds; each request also has a 15-second limit.')
    parser.add_argument('--merge-curated-only', action='store_true')
    parser.add_argument('--no-network-self-test', action='store_true')
    args = parser.parse_args(argv)
    if args.no_network_self_test:
        self_test()
        return 0
    if not 1 <= args.max_papers <= 2000 or not 0 <= args.nber_backfill <= 2000 or not 1 <= args.backfill_years <= 20 or not 20 <= args.timeout <= 600:
        parser.error('Bounds: max-papers 1–2000; nber-backfill 0–2000; backfill-years 1–20; timeout 20–600 seconds.')
    now = utc_now()
    existing = read_json(args.output)
    curated = read_json(args.curated)
    source_ids = [source.strip() for source in args.sources.split(',') if source.strip()]
    merge_only = args.merge_curated_only or source_ids == ['none']
    incoming_papers, incoming_questions, source_states = [], [], []
    if not merge_only:
        registry = read_json(args.registry)
        sources = {source['id']: source for source in registry.get('sources', [])}
        if not source_ids or any(source not in sources for source in source_ids):
            parser.error('Unknown source. Supported IDs: ' + ', '.join(sources))
        client = NetworkClient(args.timeout)
        old_statuses = {source['id']: source for source in existing.get('sourceStatuses', [])}
        for source_id in source_ids:
            papers, questions, state = fetch_source(sources[source_id], client, now, args.max_papers,
                                                    args.nber_backfill, args.backfill_years, old_statuses.get(source_id), not args.backfill)
            incoming_papers.extend(papers)
            incoming_questions.extend(questions)
            source_states.append(state)
            print(json.dumps({'source': source_id, 'status': state['status'], 'retrieved': state['retrieved'],
                              'retained': len(papers), 'questions': len(questions), 'errors': state['errors']}, ensure_ascii=False), flush=True)
    result = merge_radar(existing, incoming_papers, incoming_questions, source_states, now, curated, merge_only)
    atomic_write(args.output, result)
    print(json.dumps({'output': str(args.output), 'counts': result['counts'], 'lastSuccessfulAt': result['lastSuccessfulAt'],
                      'mergeOnly': merge_only}, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
