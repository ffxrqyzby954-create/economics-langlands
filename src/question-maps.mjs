// Keys appear in public links and issue titles. Keep them stable as the maps grow.
// A branch groups related contributions. It does not assert a citation or implication.
function work(id, year, label, authors, title, venue, url, finding, companion) {
  return {id, year, label, authors, title, venue, url, finding, companion};
}

export const maps = [
  {
    id: 'risk', field: 'Asset pricing', name: 'The equity premium',
    question: 'Which risks do stockholders get paid to bear?',
    scope: 'Why have stocks earned so much more than short-term government bills when aggregate consumption usually changes so little?',
    theory: 'Several models can fit the average premium. They disagree about what makes a dollar particularly valuable in bad times, and about which risks deserve a premium.',
    evidence: 'The historical spread mixes exposure to corporate cash flows with exposure to interest rates. Can independently measured risks explain both components, low safe rates and changes in the premium across markets?',
    root: work('premium', 1985, 'The equity premium', 'Mehra & Prescott',
      'The Equity Premium: A Puzzle', 'Journal of Monetary Economics',
      'https://doi.org/10.1016/0304-3932(85)90061-3',
      'In a calibrated endowment economy, plausible preferences and observed US consumption growth produced a much smaller stock–bill return gap than the historical one.'),
    branches: [
      {name: 'Economic mechanisms', works: [
        work('habit', 1999, 'Consumption habits', 'Campbell & Cochrane',
          'By Force of Habit: A Consumption-Based Explanation of Aggregate Stock Market Behavior', 'Journal of Political Economy',
          'https://doi.org/10.1086/250059',
          'When consumption comes close to a slowly changing habit level, investors become more sensitive to losses. The model produces higher required returns in bad times.'),
        work('growth', 2004, 'Long-run growth risk', 'Bansal & Yaron',
          'Risks for the Long Run: A Potential Resolution of Asset Pricing Puzzles', 'Journal of Finance',
          'https://doi.org/10.1111/j.1540-6261.2004.00670.x',
          'Small, persistent revisions to expected growth and changes in uncertainty can have large price effects when investors care about when uncertainty resolves.'),
        work('disasters', 2006, 'Rare disasters', 'Barro',
          'Rare Disasters and Asset Markets in the Twentieth Century', 'Quarterly Journal of Economics',
          'https://academic.oup.com/qje/article-abstract/121/3/823/1917876',
          'The model uses historical collapses across countries to calibrate rare losses. Even infrequent disasters can raise the premium and lower the safe rate.')
      ]},
      {name: 'Tests and measurement', works: [
        work('bounds', 1991, 'Bounds from returns', 'Hansen & Jagannathan',
          'Implications of Security Market Data for Models of Dynamic Economies', 'Journal of Political Economy',
          'https://doi.org/10.1086/261749',
          'Observed returns put a lower bound on how much a pricing kernel can fluctuate at a given mean. Many different economic mechanisms can satisfy the same bound.'),
        work('forecasts', 2012, 'Growth forecasts', 'Beeler & Campbell',
          'The Long-Run Risks Model and Aggregate Asset Prices: An Empirical Assessment', 'Critical Finance Review',
          'https://doi.org/10.1561/104.00000004',
          'The authors compare the growth forecasts implied by two calibrations with US data. Some versions imply stronger predictability of future growth than the data support.'),
        work('duration', 2026, 'A different bond benchmark', 'Polk & Vuolteenaho',
          'Purifying the Equity Premium', 'LSE Financial Markets Group · discussion paper',
          'https://www.fmg.ac.uk/publications/discussion-papers/purifying-equity-premium',
          'Matching stock duration with inflation-indexed bonds splits the stock–bill spread into two pieces. The authors argue that much of the puzzle shifts to the real term premium.')
      ]}
    ]
  },
  {
    id: 'development', field: 'Development economics', name: 'The productivity gap',
    question: 'Why do some countries produce so much more per worker?',
    scope: 'If workers had comparable skills and equipment, how much of the gap would remain, and what would cause it to persist?',
    theory: 'Institutions shape investment, technology adoption and where workers and capital go. Adding up separate estimates of these channels can count the same effect twice.',
    evidence: 'Measures of skills, capital quality and firm efficiency change the size of the residual. Can a model predict how much a specific reform would close the gap in a country outside its estimation sample?',
    root: work('output', 1999, 'The productivity gap', 'Hall & Jones',
      'Why Do Some Countries Produce So Much More Output Per Worker Than Others?', 'Quarterly Journal of Economics',
      'https://academic.oup.com/qje/article-abstract/114/1/83/1921741',
      'Differences in measured capital and schooling leave large differences in output per worker. The authors connect investment and productivity to the institutions and policies they call social infrastructure.'),
    branches: [
      {name: 'Institutional origins', works: [
        work('institutions', 2001, 'Colonial institutions', 'Acemoglu, Johnson & Robinson',
          'The Colonial Origins of Comparative Development: An Empirical Investigation', 'American Economic Review',
          'https://doi.org/10.1257/aer.91.5.1369',
          'Across former colonies, historical settler mortality provides a source of variation in institutions. The causal interpretation requires restrictions on other routes from mortality to income.'),
        work('mortality', 2012, 'The mortality data debate', 'Albouy',
          'The Colonial Origins of Comparative Development: An Empirical Investigation: Comment', 'American Economic Review',
          'https://doi.org/10.1257/aer.102.6.3059',
          'Albouy questions how mortality observations were assigned and compared. The original authors defend their approach and report robustness checks in a reply published alongside the comment.',
          {title: 'Acemoglu, Johnson & Robinson (2012) · Reply', url: 'https://doi.org/10.1257/aer.102.6.3077'}),
        work('skills', 2014, 'Skills and institutions', 'Acemoglu, Gallego & Robinson',
          'Institutions, Human Capital and Development', 'NBER Working Paper 19933',
          'https://www.nber.org/papers/w19933',
          'Schooling and institutions can both respond to development. Treating each as fixed independently of the other can misstate how much human capital explains.')
      ]},
      {name: 'Production and measurement', works: [
        work('allocation', 2009, 'Capital in the wrong firms', 'Hsieh & Klenow',
          'Misallocation and Manufacturing TFP in China and India', 'Quarterly Journal of Economics',
          'https://academic.oup.com/qje/article-abstract/124/4/1403/1917179',
          'The authors use plant data to estimate potential gains from reallocating inputs in Chinese and Indian manufacturing. The gains depend on how the model interprets differences in marginal products.'),
        work('error', 2021, 'Misleading productivity gaps', 'Bils, Klenow & Ruane',
          'Misallocation or Mismeasurement?', 'Journal of Monetary Economics',
          'https://www.sciencedirect.com/science/article/pii/S0304393221000970',
          'Reporting errors can make plants look very different in productivity. Using changes in inputs and revenue to adjust for error reduces estimated gains from reallocation.'),
        work('accounting', 2026, 'Remeasuring inputs', 'Lagakos & Schoellman',
          'Accounting for Cross-Country Income Differences Revisited', 'NBER Working Paper 35826',
          'https://www.nber.org/papers/w35826',
          'New measures of labor and capital change how much income dispersion measured inputs explain. The review separates these accounting shares from the causes of investment and efficiency.')
      ]}
    ]
  },
  {
    id: 'cycles', field: 'Macroeconomics', name: 'Business cycles',
    question: 'What sets off a boom or a recession?',
    scope: 'Output, hours and investment often move together. How much of that movement comes from outside shocks, and how much does the economy generate or amplify internally?',
    theory: 'Different accounts of credit, incentives and spending can produce the same movements in aggregate quantities. They need not predict the same consequences of a policy change.',
    evidence: 'Even the sign of the hours response to a productivity shock can depend on the time-series assumptions. Which structural account predicts joint movements in output, hours, investment and prices across policy regimes?',
    root: work('fluctuations', 1982, 'Business cycles', 'Kydland & Prescott',
      'Time to Build and Aggregate Fluctuations', 'Econometrica',
      'https://www.minneapolisfed.org/~/media/files/research/prescott/papers/timetobuild.pdf?la=en',
      'A model with technology shocks and investment projects that take time to complete can reproduce several US business-cycle patterns. Matching these patterns leaves room for other drivers.'),
    branches: [
      {name: 'Technology and hours', works: [
        work('hours', 1999, 'Hours fall after a shock', 'Galí',
          'Technology, Employment, and the Business Cycle: Do Technology Shocks Explain Aggregate Fluctuations?', 'American Economic Review',
          'https://doi.org/10.1257/aer.89.1.249',
          'Using long-run restrictions to identify technology shocks, Galí finds a short-run fall in hours after a productivity improvement in many industrialized economies.'),
        work('levels', 2003, 'The sign can reverse', 'Christiano, Eichenbaum & Vigfusson',
          'What Happens After a Technology Shock?', 'NBER Working Paper 9819',
          'https://www.nber.org/papers/w9819',
          'Using the level of hours per person instead of its change in a US specification, the authors find that hours rise after a favorable technology shock.'),
        work('driver', 2020, 'A common driver', 'Angeletos, Collard & Dellas',
          'Business-Cycle Anatomy', 'American Economic Review',
          'https://doi.org/10.1257/aer.20181174',
          'The authors isolate a common component of US fluctuations at business-cycle frequencies. Its weak link to productivity and inflation challenges several familiar explanations.')
      ]},
      {name: 'Sources and amplification', works: [
        work('wedges', 2007, 'Different causes, same data', 'Chari, Kehoe & McGrattan',
          'Business Cycle Accounting', 'Econometrica',
          'https://www.minneapolisfed.org/research/staff-reports/business-cycle-accounting',
          'Different economic frictions can appear as the same gap in a benchmark model’s equations. Measuring that gap narrows the search for an explanation while leaving its exact origin open.'),
        work('internal', 2020, 'Self-sustaining cycles', 'Beaudry, Galizia & Portier',
          'Putting the Cycle Back into Business Cycle Analysis', 'American Economic Review',
          'https://doi.org/10.1257/aer.20190789',
          'The authors examine whether internal feedback can repeatedly generate booms and busts. Evidence on periodic movements motivates a model in which shocks disturb an ongoing cycle.'),
        work('global', 2026, 'Shocks across borders', 'Forbes, Ha & Kose',
          'Heaven or Earth? The Evolving Role of Global Shocks for Domestic Monetary Policy', 'NBER Working Paper 34806',
          'https://www.nber.org/papers/w34806',
          'A decomposition for advanced economies over 1970–2024 finds a growing role for global shocks. The estimated mix of domestic and international drivers changes over time.')
      ]}
    ]
  },
  {
    id: 'wages', field: 'Labor economics', name: 'Wage dispersion',
    question: 'Why do similar workers earn different wages?',
    scope: 'If the same worker could move between two employers, how much would pay change because of the firm, the job match or the offers the worker can reach?',
    theory: 'Search costs and employer power can sustain different wages for equally productive workers. Amenities, skills that a researcher cannot observe and the quality of a particular match can generate similar patterns.',
    evidence: 'People who switch firms choose where and when to move. What share of pay dispersion would remain if comparable workers faced the same offers, and would that share predict the effects of a change in mobility costs?',
    root: work('search', 1962, 'Wage dispersion', 'Stigler',
      'Information in the Labor Market', 'Journal of Political Economy',
      'https://www.nber.org/books-and-chapters/investment-human-beings/information-labor-market',
      'Learning about wages takes time and effort. A worker may accept a job before finding the best offer, making the information workers can obtain part of the explanation for wage differences.'),
    branches: [
      {name: 'How pay is set', works: [
        work('offers', 1998, 'Search while employed', 'Burdett & Mortensen',
          'Wage Differentials, Employer Size, and Unemployment', 'International Economic Review',
          'https://doi.org/10.2307/2527292',
          'When employed workers keep searching, higher offers can attract more workers and retain them longer. Different wages can coexist in equilibrium even with identical workers and firms.'),
        work('size', 2011, 'How big is the gap?', 'Hornstein, Krusell & Violante',
          'Frictional Wage Dispersion in Search Models: A Quantitative Assessment', 'American Economic Review',
          'https://doi.org/10.1257/aer.101.7.2873',
          'Calibrating standard search models to observed employment flows leaves far less dispersion than researchers see among apparently similar workers. Some richer models relax that restriction.'),
        work('power', 2025, 'Outside options', 'Kline',
          'Labor Market Monopsony: Fundamentals and Frontiers', 'NBER Working Paper 33467',
          'https://www.nber.org/papers/w33467',
          'The review connects employers’ wage-setting power to the distribution of workers’ alternatives. A wage below marginal product alone does not establish the size of the efficiency loss.')
      ]},
      {name: 'Evidence from job moves', works: [
        work('akm', 1999, 'Workers versus firms', 'Abowd, Kramarz & Margolis',
          'High Wage Workers and High Wage Firms', 'Econometrica',
          'https://onlinelibrary.wiley.com/doi/abs/10.1111/1468-0262.00020',
          'Following French employees across employers separates persistent worker and firm components of earnings under an additive model. Sorting determines how often high earners work at high-paying firms.'),
        work('mobility', 2020, 'Sparse job moves', 'Kline, Saggio & Sølvsten',
          'Leave-Out Estimation of Variance Components', 'Econometrica',
          'https://doi.org/10.3982/ECTA16410',
          'When few people move between firms, noisy estimates can inflate the measured spread of firm effects. The authors develop leave-out estimators to correct this bias.'),
        work('causal', 2026, 'The causal effect of a move', 'Huang et al.',
          'Do Firm Effects Add Up?', 'NBER Working Paper 36098',
          'https://www.nber.org/papers/w36098',
          'Huang, Lamadon, Mogstad, Shaikh and Wilhelm derive conditions for firm effects to describe movers’ wage changes. Applying the estimates to a randomly chosen worker requires extra assumptions.')
      ]}
    ]
  },
  {
    id: 'coordination', field: 'Game theory', name: 'Equilibrium selection',
    question: 'When several equilibria are possible, which one occurs?',
    scope: 'Everyone might keep money in a bank if others stay, or rush to withdraw if others run. Can we predict coordination before we see what people do?',
    theory: 'Specific information structures can select one outcome. The prediction can change when people observe prices, receive common signals or differ in their incentives.',
    evidence: 'In some experiments different rules predict the same action. Can a rule fixed in advance predict choices and the frequency of coordination failure in new groups with different information and payoffs?',
    root: work('selection', 1988, 'Equilibrium selection', 'Harsanyi & Selten',
      'A General Theory of Equilibrium Selection in Games', 'MIT Press · book',
      'https://mitpress.mit.edu/9780262081733/a-general-theory-of-equilibrium-selection-in-games/',
      'A game can reward everyone for coordinating on one outcome while making another safer if others choose differently. Harsanyi and Selten develop a theory for selecting among equilibria.'),
    branches: [
      {name: 'Information and incentives', works: [
        work('noise', 1993, 'Small private signals', 'Carlsson & van Damme',
          'Global Games and Equilibrium Selection', 'Econometrica',
          'https://research.tilburguniversity.edu/en/publications/global-games-and-equilibrium-selection/',
          'In a class of two-player games, adding small private errors to payoff observations and letting them vanish selects the risk-dominant equilibrium under the paper’s assumptions.'),
        work('currency', 1998, 'Currency attacks', 'Morris & Shin',
          'Unique Equilibrium in a Model of Self-Fulfilling Currency Attacks', 'American Economic Review',
          'https://economics.mit.edu/sites/default/files/publications/morris-uniqueequilibriuminamodelofselffulfillingat.pdf',
          'With sufficiently precise private signals in the authors’ currency model, speculators follow a unique cutoff rule even when common knowledge would allow several outcomes.'),
        work('prices', 2006, 'Prices restore multiplicity', 'Angeletos & Werning',
          'Crises and Prices: Information Aggregation, Multiplicity, and Volatility', 'American Economic Review',
          'https://doi.org/10.1257/aer.96.5.1720',
          'Prices aggregate dispersed information. When traders learn from an endogenous market price, several outcomes can return even with very precise private information.')
      ]},
      {name: 'Experimental evidence', works: [
        work('minimum', 1990, 'The weakest link', 'Van Huyck, Battalio & Beil',
          'Tacit Coordination Games, Strategic Uncertainty, and Coordination Failure', 'American Economic Review',
          'https://econweb.ucsd.edu/~jandreon/Econ264/papers/Van%20Huyck%20et%20al%20AER%201990.pdf',
          'When the smallest effort in a group sets its performance, groups can settle on low effort even though everyone would earn more if all chose high effort.'),
        work('public', 2004, 'Public and private signals', 'Heinemann, Nagel & Ockenfels',
          'The Theory of Global Games on Test: Experimental Analysis of Coordination Games with Public and Private Information', 'Econometrica',
          'https://onlinelibrary.wiley.com/doi/abs/10.1111/j.1468-0262.2004.00544.x',
          'Participants often use threshold rules. With common information their thresholds shift toward the outcome that pays more to everyone, relative to the global-game prediction.'),
        work('asymmetry', 2024, 'Unequal incentives', 'Heinemann',
          'An Experimental Test of the Global-Game Selection in Coordination Games with Asymmetric Players', 'Journal of Economic Behavior & Organization',
          'https://doi.org/10.1016/j.jebo.2023.12.028',
          'Asymmetry separates predictions that coincide in simpler games. In these experiments, responding to a uniform belief about others’ actions predicts choices better than the global-game selection.')
      ]}
    ]
  }
];

export const allWorks = map => [map.root, ...map.branches.flatMap(branch => branch.works)];
