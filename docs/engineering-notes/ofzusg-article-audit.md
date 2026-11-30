# ofzusg part 2: Harbor article audit (claim-by-claim)

Generated 2026-11-30 from the edit logs. Scope: the 18 articles Harbor published (commits titled "Publish:").
Every content change is a removal or a correction to a dataset-verified name/length; no new facts were added.
"before" is the plain text of what was removed or replaced (truncated at 400 chars).

Totals: 136 content edits (A=63, D=61, C=7, B=3, E=2), 97 link repairs.

## how-to-query-worker-data-using-perallpeoplef-table-the-complete-oracle-hcm-devel

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 17 min read | templated value; 3831 words at 230 wpm |
| 2 | A fabricated/unsourced statistic | replace | is ranked as one of the top three most frequent mistakes in Oracle Fusion SQL development, and in a | is a common mistake, and in a | unsourced ranking |
| 3 | A fabricated/unsourced statistic | remove box | Did You Know? SQL-based reporting in Oracle Fusion can process hundreds of thousands of rows in under 3 minutes when optimized, compared to much longer durations for non-indexed queries. Source: orbitanalytics.com | (removed) | unsupported performance figure |
| 4 | A fabricated/unsourced statistic | remove box | Did You Know? Organizations transitioning from manual HR reports to automated self-service analytics in Oracle HCM Cloud achieve a 79% increase in reporting productivity. Source: oracle.com | (removed) | unsupported statistic |
| 5 | D factually wrong | remove el tr | PERSON_TYPE_ID NUMBER Links to PER_PERSON_TYPES for employee, contingent worker, etc. | (removed) | not a PER_ALL_PEOPLE_F column (dataset) |
| 6 | D factually wrong | remove el tr | DATE_OF_BIRTH DATE Worker date of birth. Used for age-band analytics. | (removed) | not on PER_ALL_PEOPLE_F; DATE_OF_BIRTH is on PER_PERSONS |
| 7 | D factually wrong | remove el tr | NATIONAL_IDENTIFIER VARCHAR2 National ID or social security number depending on legislative context. | (removed) | not on PER_ALL_PEOPLE_F; see PER_NATIONAL_IDENTIFIERS |
| 8 | D factually wrong | remove el tr | GENDER VARCHAR2 Worker gender code. Commonly used in diversity reports. | (removed) | not on PER_ALL_PEOPLE_F; sex is on PER_PEOPLE_LEGISLATIVE_F |
| 9 | D factually wrong | replace | p.DATE_OF_BIRTH, p.GENDER, p.NATIONAL_IDENTIFIER in the base query | p.PERSON_ID, p.PERSON_NUMBER, | columns not on PER_ALL_PEOPLE_F; PERSON_NUMBER is (dataset) |
| 10 | D factually wrong | replace | (a name correction, a date of birth update, a person type change) | (removed) | names and DOB are not stored in this table |
| 11 | D factually wrong | remove section h3 | Query 1: Active Worker Count by Gender SELECT p.GENDER, COUNT(p.PERSON_ID) AS worker_count FROM PER_ALL_PEOPLE_F p WHERE SYSDATE BETWEEN p.EFFECTIVE_START_DATE AND p.EFFECTIVE_END_DATE GROUP BY p.GENDER ORDER BY worker_count DESC; | (removed) | query relies on GENDER, not a PER_ALL_PEOPLE_F column |
| 12 | D factually wrong | remove section h3 | Query 2: Workers with National Identifier (Active Records Only) SELECT p.PERSON_ID, p.NATIONAL_IDENTIFIER, p.DATE_OF_BIRTH, p.GENDER, p.EFFECTIVE_START_DATE FROM PER_ALL_PEOPLE_F p WHERE SYSDATE BETWEEN p.EFFECTIVE_START_DATE AND p.EFFECTIVE_END_DATE AND p.NATIONAL_IDENTIFIER IS NOT NULL ORDER BY p.EFFECTIVE_START_DATE DESC; | (removed) | query relies on NATIONAL_IDENTIFIER/DATE_OF_BIRTH/GENDER, not on this table |
| 13 | D factually wrong | replace | p.GENDER in Query 3 | p.CREATION_DATE | not a PER_ALL_PEOPLE_F column |
| 14 | D factually wrong | replace | Query 3: Recently Created Person Records | Recently Created Person Records | queries 1-2 removed |
| 15 | D factually wrong | replace | These three patterns are the building blocks. | These patterns are the building blocks. | queries 1-2 removed |
| 16 | D factually wrong | replace | p.GENDER, p.DATE_OF_BIRTH in the names join | pn.LAST_NAME | not PER_ALL_PEOPLE_F columns |
| 17 | D factually wrong | remove section h3 | Worker Age Band Distribution for Workforce Planning SELECT CASE WHEN FLOOR(MONTHS_BETWEEN(SYSDATE, p.DATE_OF_BIRTH) / 12) BETWEEN 18 AND 29 THEN '18-29' WHEN FLOOR(MONTHS_BETWEEN(SYSDATE, p.DATE_OF_BIRTH) / 12) BETWEEN 30 AND 39 THEN '30-39' WHEN FLOOR(MONTHS_BETWEEN(SYSDATE, p.DATE_OF_BIRTH) / 12) BETWEEN 40 AND 49 THEN '40-49' WHEN FLOOR(MONTHS_BETWEEN(SYSDATE, p.DATE_OF_BIRTH) / 12) BETWEEN 50 | (removed) | query relies on DATE_OF_BIRTH, not on this table |
| 18 | D factually wrong | remove el li | Avoid exposing NATIONAL_IDENTIFIER in reports unless explicitly required and masked. | (removed) | column is not on this table |
| 19 | D factually wrong | remove el li | Ignoring LEGISLTIVE_DATA_GROUP_ID: In multi-country implementations, this column scopes data to a specific legislative context. Omitting it can return data across countries unintentionally. | (removed) | misspelled; column not on PER_ALL_PEOPLE_F |
| 20 | D factually wrong | remove el li | Partition pruning awareness. In Oracle Fusion Cloud's managed database environment, PER_ALL_PEOPLE_F may benefit from partition pruning on effective date ranges. Date-bounded queries allow the optimizer to skip historical partitions entirely. | (removed) | speculative, presented as technique |
| 21 | C misleading verification | replace | PERSON_ID and EFFECTIVE_START_DATE are indexed. | (removed) | unsourced claim about indexes |
| 22 | C misleading verification | replace | The 24C release documentation remains the most detailed publicly available reference as of 2026 and covers every column with data type, length, and descriptive context. | (removed) | unverifiable claim about Oracle docs |
| 23 | D factually wrong | replace | storing core person-level demographic and identification data | storing core person-level identification data | demographics are not in this table |
| 24 | D factually wrong | replace | Beyond basic headcount and demographic queries | Beyond basic headcount queries | demographic queries removed |
| 25 | D factually wrong | replace | from basic demographic pulls to point-in-time historical headcount and workforce age band analysis | from basic pulls to point-in-time historical headcount | age-band section removed |

## irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace | the #1 cause | a common cause | unsourced ranking |
| 3 | A fabricated/unsourced statistic | replace | Most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for EEO-1 and ACA calculations. | Compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data that EEO-1 and ACA calculations use. | unsupported generalisation, softened to what can be said |
| 4 | A fabricated/unsourced statistic | replace | most compliance reporting requires physical SQL because OTBI subject areas do not expose everything you need. | compliance reporting often needs physical SQL, because OTBI subject areas may not expose everything you need. | unsupported generalisation |
| 5 | A fabricated/unsourced statistic | replace | 19 min read | 13 min read | templated value; 2879 words at 230 wpm |
| 6 | A fabricated/unsourced statistic | remove box | Did You Know? 26% of North American job seekers reporting a 'great candidate experience' in 2026, which means you still risk talent loss before records ever cleanly map into PER_ALL_PEOPLE_F. | (removed) | unsourced statistic |
| 7 | A fabricated/unsourced statistic | remove box | Did You Know? 60% of candidates report a poor experience in 2026, most often tied to communication failures across the recruiting lifecycle, which increases the risk that lifecycle datasets stay incomplete until they map cleanly into PER_ALL_PEOPLE_F. | (removed) | unsourced statistic |
| 8 | A fabricated/unsourced statistic | remove el div | Recruiting data shows candidate volume dwarfs eventual hire counts across the applicant lifecycle. | (removed) | unsourced chart, truncated source |
| 9 | A fabricated/unsourced statistic | remove el div | “The right tables, race/ethnicity codes, and job category mappings take days to find without a guide.” | (removed) | unsupported claim |
| 10 | A fabricated/unsourced statistic | replace | It eliminates 95% of the “why does my headcount look wrong” fire drills | It heads off many of the “why does my headcount look wrong” fire drills | invented percentage |
| 11 | D factually wrong | replace | Build a candidate event set from IRC_CANDIDATES (application created, submitted, status changes). | Build a candidate set from IRC_CANDIDATES . | IRC_CANDIDATES has no application/stage columns (dataset) |
| 12 | D factually wrong | replace | Count candidate records and group by candidate stage from | Count candidate records from | no stage column on IRC_CANDIDATES (dataset) |
| 13 | D factually wrong | replace | Date-effective history and latest-change semantics prevent mismatches | Date-effective history semantics prevent mismatches | PER_ALL_PEOPLE_F has no latest-change column |
| 14 | D factually wrong | replace | date-effective filtering and latest-change semantics on PER_ALL_PEOPLE_F | date-effective filtering on PER_ALL_PEOPLE_F | PER_ALL_PEOPLE_F has no latest-change column |
| 15 | A fabricated/unsourced statistic | replace | The #1 cause of broken applicant lifecycle metrics is | A common cause of broken applicant lifecycle metrics is | unsourced ranking |

## oracle-fusion-hcm-data-model-separate-transactional-and-analytics-objects

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | the #1 cause | a common cause | unsourced ranking |
| 2 | A fabricated/unsourced statistic | replace | 19 min read | 11 min read | templated value; 2537 words at 230 wpm |

## oracle-fusion-hcm-schema-when-a-pdf-beats-browser-search

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 12 min read | templated value; 2773 words at 230 wpm |
| 2 | A fabricated/unsourced statistic | remove box | Did You Know? Grep: Start at 1st play, read everything and filter if criteria doesn’t match (linear scan, 1M words). Source: Johns Hopkins University, Kevin Duh | (removed) | off-topic statistic, unverifiable attribution |
| 3 | A fabricated/unsourced statistic | remove el div | Grep must read everything to filter non-matches, making it slow for one million words. Source: Johns Hopkins University, Kevin Duh | (removed) | off-topic data card |

## oracle-fusion-hcm-table-suffixes-what-f-tl-and-v-signal

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | the #1 cause | a common cause | unsourced ranking |
| 2 | A fabricated/unsourced statistic | replace | 19 min read | 8 min read | templated value; 1729 words at 230 wpm |

## oracle-hcm-tables-and-views-which-reference-answers-what

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 8 min read | templated value; 1945 words at 230 wpm |

## otbi-subject-areas-vs-oracle-hcm-tables-know-the-boundary

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 9 min read | templated value; 2085 words at 230 wpm |

## per-all-people-f-vs-per-all-assignments-f-mapping-the-core-relationship-in

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace x3 | the #1 cause | a common cause | unsourced ranking |
| 3 | A fabricated/unsourced statistic | replace | Most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for EEO-1 and ACA calculations. | Compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data that EEO-1 and ACA calculations use. | unsupported generalisation, softened to what can be said |
| 4 | A fabricated/unsourced statistic | replace | 19 min read | 10 min read | templated value; 2290 words at 230 wpm |
| 5 | D factually wrong | replace | for stable identity attributes (names, person number, global identifiers) | for stable identity attributes (person number, global identifiers) | names live in PER_PERSON_NAMES_F |
| 6 | D factually wrong | replace | p.full_name in the join skeleton | (removed) | FULL_NAME is not on PER_ALL_PEOPLE_F (dataset) |
| 7 | D factually wrong | replace x2 | PAY_RUN_RESULTS_F | PAY_RUN_RESULTS | dataset has PAY_RUN_RESULTS; no _F table |

## per-all-people-f-vs-per-all-assignments-f-which-drives-assignment-security

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace x2 | the #1 cause | a common cause | unsourced ranking |
| 3 | A fabricated/unsourced statistic | replace | Most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for EEO-1 and ACA calculations. | Compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data that EEO-1 and ACA calculations use. | unsupported generalisation, softened to what can be said |
| 4 | A fabricated/unsourced statistic | replace | 19 min read | 12 min read | templated value; 2755 words at 230 wpm |
| 5 | D factually wrong | remove el p | Also note the bypass scenario. When you connect to the APPS Oracle User with a restricted security profile you can access the secure tables directly if you want to bypass the security restrictions defined in your security profile. If your testing uses different connection patterns than your BI layer, you can get “contradictory” results. | (removed) | E-Business Suite concept; Fusion has no APPS user |
| 6 | D factually wrong | remove el p | There are two types of security profile: Unrestricted and Restricted. In an unrestricted profile, a responsibility has unrestricted access to data in Oracle HRMS tables. That means person vs assignment differences are less likely to show up as missing rows, because the secure view filtering aligns with base-table visibility. | (removed) | EBS responsibilities model, not Fusion |
| 7 | D factually wrong | remove box | Did You Know? Restricted security profiles may restrict access to the following entities: Organizations, People, Assignments, Positions, Vacancies, Payrolls. | (removed) | EBS HRMS list |
| 8 | D factually wrong | remove el div | Restricted security profiles limit visibility to just six entity types, including both People and Assignments. | (removed) | EBS HRMS source presented as Fusion |

## per-all-people-f-vs-per-all-assignments-f-which-drives-effective-dating-oracle-f

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace x3 | the #1 cause | a common cause | unsourced ranking |
| 3 | A fabricated/unsourced statistic | replace | Most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for EEO-1 and ACA calculations. | Compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data that EEO-1 and ACA calculations use. | unsupported generalisation, softened to what can be said |
| 4 | A fabricated/unsourced statistic | replace | most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for calculations. | compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data a calculation uses. | unsupported generalisation |
| 5 | A fabricated/unsourced statistic | replace | 19 min read | 11 min read | templated value; 2594 words at 230 wpm |
| 6 | A fabricated/unsourced statistic | replace x5 | And here is the kicker: 9% of adults had used a datin | (removed) | off-topic statistic in meta/og/JSON-LD description |
| 7 | A fabricated/unsourced statistic | replace | And here is the kicker: 9% of adults had used a dating site or app in the past year , which is exactly the kind of denominator drift you get when you treat PER_ALL_PEOPLE_F like PER_ALL_ASSIGNMENTS_F (or vice versa). | Treating PER_ALL_PEOPLE_F like PER_ALL_ASSIGNMENTS_F (or vice versa) changes the denominator. | off-topic dating-app statistic |
| 8 | A fabricated/unsourced statistic | remove box | Did You Know? 9% of adults had used a dating site or app in the past year | (removed) | off-topic statistic |
| 9 | A fabricated/unsourced statistic | remove box | Did You Know? 30% of U.S. adults have ever used an online dating site or app | (removed) | off-topic statistic |
| 10 | A fabricated/unsourced statistic | remove el div | Younger and LGB adults report much higher online dating usage than others. | (removed) | off-topic chart |
| 11 | A fabricated/unsourced statistic | remove el p | Why we include that chart metaphor here is simple. In both “effective dating” concepts, the denominator matters. In Oracle HCM, the denominator is which effective row set you choose. | (removed) | refers to removed chart |
| 12 | C misleading verification | replace | For example, the table-detail pages we saw during our sitemap analysis confirm that these structures are designed as date-tracked history containers. | (removed) | implied verification that did not happen |

## per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace | Most compliance reporting requires physical SQL because OTBI subject areas don't expose the raw legislative data needed for EEO-1 and ACA calculations. | Compliance reporting often needs physical SQL, because OTBI subject areas may not expose all of the raw legislative data that EEO-1 and ACA calculations use. | unsupported generalisation, softened to what can be said |
| 3 | A fabricated/unsourced statistic | replace | 19 min read | 10 min read | templated value; 2247 words at 230 wpm |
| 4 | D factually wrong | replace | is 150 characters in PER_ALL_PEOPLE_F | is 150 characters in PER_PERSON_NAMES_F | LAST_NAME is on PER_PERSON_NAMES_F (dataset), not PER_ALL_PEOPLE_F |
| 5 | D factually wrong | replace x2 | The FULL_NAME VARCHAR2 limit is 240 characters | FULL_NAME in PER_PERSON_NAMES_F is VARCHAR2(2000) | dataset: FULL_NAME VARCHAR2(2000) on PER_PERSON_NAMES_F |
| 6 | D factually wrong | replace | truncates FULL_NAME from PER_ALL_PEOPLE_F? | truncates FULL_NAME from PER_PERSON_NAMES_F? | FULL_NAME is not on PER_ALL_PEOPLE_F |
| 7 | D factually wrong | replace | BI Publisher and fast formula edge cases | BI Publisher edge cases | Fast Formula is not part of BI Publisher layouts |
| 8 | D factually wrong | remove el p | And if you try to “fix” names using fast formula, you can easily mask the real issue. fast formula can format and choose which fields to display, but it does not correct the underlying record scope. If PER_PERSON_NAMES_F returns multiple rows, fast formula can’t magically pick the correct one unless you already narrowed the dataset. | (removed) | Fast Formula is not part of BI Publisher layouts |
| 9 | D factually wrong | remove section h3 | How do fast formula and BI Publisher interact with PER_PERSON_NAMES_F joins? fast formula can format or choose which display fields to show, but it cannot correct row multiplication caused by ineffective joins. If PER_ALL_PEOPLE_F vs PER_PERSON_NAMES_F is returning multiple rows, fast formula will format the wrong candidates unless you already filtered the effective-dated dataset. | (removed) | Fast Formula is not part of BI Publisher layouts |
| 10 | A fabricated/unsourced statistic | replace | The right tables, race/ethnicity codes, and job category mappings take days to find without a guide. | (removed) | unsupported claim |
| 11 | A fabricated/unsourced statistic | replace | is the #1 cause of inflated | is a common cause of inflated | unsourced ranking |

## per-persons-and-per-all-people-f-what-each-row-represents

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 7 min read | templated value; 1700 words at 230 wpm |
| 2 | D factually wrong | replace | PER_PERSONS PERSON_ID, PERSON_NUMBER | PER_PERSONS PERSON_ID | PER_PERSONS has no PERSON_NUMBER (dataset) |
| 3 | D factually wrong | replace | SELECT p.person_number FROM per_persons p | papf.person_number, | query would fail: column is on PER_ALL_PEOPLE_F (alias papf) |

## per-persons-and-per-all-people-f-where-person-data-diverges

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 7 min read | templated value; 1646 words at 230 wpm |
| 2 | D factually wrong | replace | For PERSON_NUMBER or BUSINESS_GROUP_ID , compare | For BUSINESS_GROUP_ID , compare | PERSON_NUMBER is only on PER_ALL_PEOPLE_F (dataset) |
| 3 | D factually wrong | replace | PERSON_NUMBER Choose the exposed definition that fits its business use. | PERSON_NUMBER Take it from PER_ALL_PEOPLE_F; PER_PERSONS has no PERSON_NUMBER column. | PERSON_NUMBER is only on PER_ALL_PEOPLE_F (dataset) |

## per-persons-and-per-all-people-f-where-person-identity-starts

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 7 min read | templated value; 1724 words at 230 wpm |

## per-persons-and-per-all-people-f-why-both-tables-matter-in-oracle-hcm

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 7 min read | templated value; 1687 words at 230 wpm |

## release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 15 min read | 13 min read | templated value; 3098 words at 230 wpm |
| 2 | D factually wrong | replace x7 | ANC_ABS_PLANS_F | ANC_ABSENCE_PLANS_F | table name does not exist; dataset has ANC_ABSENCE_PLANS_F |
| 3 | D factually wrong | replace x6 | ANC_ABS_REASONS_F | ANC_ABSENCE_REASONS_F | dataset has ANC_ABSENCE_REASONS_F |
| 4 | D factually wrong | replace x6 | ANC_ABS_TYPES_F | ANC_ABSENCE_TYPES_F | dataset has ANC_ABSENCE_TYPES_F |
| 5 | D factually wrong | replace x5 | ANC_PER_PLAN_ENROLLMENTS | ANC_PER_PLAN_ENROLLMENT | dataset has the singular name |
| 6 | A fabricated/unsourced statistic | replace | With 95% of HCM Employee and Manager Self-Service pages already transitioned to Redwood by Release 26A, the remaining | The remaining | unsourced percentage |
| 7 | A fabricated/unsourced statistic | remove el tr | Oracle aims for what UX adoption milestone in 2026? 100% Redwood UX adoption across all Oracle Cloud Applications by end of 2026, making this schema shift non-optional for all oracle fusion hcm implementations. | (removed) | unsupported Oracle commitment |
| 8 | C misleading verification | remove el tr | What profile option enables the Redwood Absence schema? ORA_ANC_ADMIN_ABSENCE_VBCS_UI_ENABLED must be enabled at the site level to activate the VBCS-driven data layer and the new schema behavior. | (removed) | unverifiable profile option presented as schema gate |
| 9 | D factually wrong | remove el tr | Does Release 26A change column names in ANC_ tables? Column names are generally stable, but 4 new audit columns are now surfaced via VBCS and exposed directly in Absence Redwood pages for report writers. | (removed) | WHO columns are standard, not new in 26A |
| 10 | D factually wrong | remove el li | Four new audit columns are now surfaced directly on Absence pages via VBCS. | (removed) | WHO columns are standard, not new |
| 11 | D factually wrong | remove el li | Audit column availability: The four new audit columns (CREATION_DATE, CREATED_BY, LAST_UPDATE_DATE, LAST_UPDATED_BY) are now more reliably available directly in the base tables via the VBCS-driven layer, which is useful for compliance reports. | (removed) | WHO columns are standard, not new |
| 12 | A fabricated/unsourced statistic | remove box | Did You Know? 100% of new Absence Plan criteria must now use the Condition Builder in Release 26A. Existing plans configured with the legacy Expression Builder are read-only until migrated. Source: oracle.com | (removed) | unsupported statistic |
| 13 | C misleading verification | remove box | Did You Know? The Redwood Absence Management schema in 26A requires the profile option ORA_ANC_ADMIN_ABSENCE_VBCS_UI_ENABLED to be enabled at site level. Without it, none of the new VBCS-driven data behaviors or the 4 new audit columns activate. Source: Oracle Help Center | (removed) | unverifiable profile option + "4 new audit columns" |
| 14 | A fabricated/unsourced statistic | remove el p | Performance is a real concern in oracle cloud hcm after the Release 26A Redwood Absence Management schema shifts. Redwood page load times for Absence Management administrative pages have been measured at roughly 3.5x slower than the legacy Responsive UI in early 26A benchmarks. | (removed) | fabricated benchmark |
| 15 | A fabricated/unsourced statistic | remove el p | For report writers and SQL developers, the performance implication is indirect but important: users experiencing slower Redwood UI pages are more likely to run batch reports during peak hours, increasing load on the reporting layer. Plan your scheduled reports accordingly. | (removed) | depends on the removed benchmark |
| 16 | C misleading verification | remove el p | If your environment has enabled the ORA_ANC_ADMIN_ABSENCE_VBCS_UI_ENABLED profile option, be aware that the REST layer now mediates some data writes. For integration developers using direct DML against ANC_ tables, confirm with Oracle Support that your approach is still supported in 26A. The recommended path for real-time event-driven absence integrations in 2026 is HCM Atom Feeds, not direct tabl | (removed) | unverifiable profile option |
| 17 | C misleading verification | remove section h2 | Enabling the 26A Redwood Absence Schema: The Profile Option That Controls Everything One profile option gates the entire Release 26A Redwood Absence Management schema shift behavior: ORA_ANC_ADMIN_ABSENCE_VBCS_UI_ENABLED . Until this is enabled at site level, your environment stays on the legacy ADF-based Absence administrative pages. The Condition Builder does not activate. The four new audit col | (removed) | section built on an unverifiable profile option |
| 18 | D factually wrong | remove el p | Here is a practical query template for pulling active absence entries with type and reason context in oracle cloud hcm: | (removed) | intro to a query that uses columns that do not exist |
| 19 | D factually wrong | remove el pre | SELECT pap.person_number, pap.full_name, ent.start_date, ent.end_date, ent.duration, ent.status, typ.name AS absence_type, rsn.name AS absence_reason, ent.creation_date, ent.created_by, ent.last_update_date, ent.last_updated_by FROM anc_per_abs_entries ent JOIN per_all_people_f pap ON ent.person_id = pap.person_id AND TRUNC(SYSDATE) BETWEEN pap.effective_start_date AND pap.effective_end_date JOIN | (removed) | ent.status, ent.reason_id, pap.full_name do not exist (dataset) |
| 20 | D factually wrong | remove el p | The four audit columns (CREATION_DATE, CREATED_BY, LAST_UPDATE_DATE, LAST_UPDATED_BY) in this query are now reliably populated for all entries created after the 26A Redwood migration is activated via the profile option. | (removed) | WHO columns are standard, not new |
| 21 | B unsupported marketing | replace | Here is the definitive list for developers. | Here is the list. | overclaim |
| 22 | B unsupported marketing | replace | Faster than Oracle docs. No nested dropdowns. | (removed) | unsupported comparison |
| 23 | B unsupported marketing | replace | Structured courses trusted by HCM professionals worldwide. | Structured courses for HCM professionals. | unsupported endorsement claim |

## understanding-oracle-hcm-per-all-people-f-table

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | That single column eliminates 95% of duplicate row problems. | That single column prevents a common source of duplicate rows. | invented percentage |
| 2 | A fabricated/unsourced statistic | replace | the #1 cause | a common cause | unsourced ranking |
| 3 | A fabricated/unsourced statistic | replace | 19 min read | 9 min read | templated value; 2141 words at 230 wpm |
| 4 | A fabricated/unsourced statistic | replace | the difference between a 95 percent clean run and a data storm | the difference between a clean run and a data storm | invented percentage |
| 5 | D factually wrong | remove box | Did You Know? There are 4 main HCM table types: _F, _TL, _VL, _B. | (removed) | not a real taxonomy |
| 6 | D factually wrong | replace | suffixes like _F for the full history and _TL for translation history | suffixes like _F for date-effective history and _TL for translated text | _TL holds translations, not history |
| 7 | D factually wrong | replace | SQL using p.full_name, p.effective_latest_change, a.assignment_status, a.effective_date | SELECT p.person_id, a.assignment_status_type FROM PER_ALL_PEOPLE_F p JOIN PER_ALL_ASSIGNMENTS_M a ON p.person_id = a.person_id WHERE :as_of_date BETWEEN p.effective_start_date AND p.effective_end_date AND :as_of_date BETWEEN a.effective_start_date AND a.effective_end_date AND a.effective_latest_change = 'Y'; | four non-existent columns; rewritten with dataset-verified columns only |
| 8 | D factually wrong | replace | use EFFECTIVE_LATEST_CHANGE = 'Y' on date-effective tables to ensure you pull the most current record for any given PERSON_ID | combine the as-of date range with EFFECTIVE_LATEST_CHANGE = 'Y' on PER_ALL_ASSIGNMENTS_M (PER_ALL_PEOPLE_F has no such column) | column exists only on assignment _M tables |
| 9 | D factually wrong | replace | Filter for the current state by applying EFFECTIVE_LATEST_CHANGE = 'Y' and constrain by the relevant date window. | Filter for the current state with the as-of date window, and add EFFECTIVE_LATEST_CHANGE = 'Y' when you join PER_ALL_ASSIGNMENTS_M. | column not on PER_ALL_PEOPLE_F |
| 10 | D factually wrong | replace x3 | BI Publisher with fast formula | BI Publisher | Fast Formula is not a BI Publisher feature |
| 11 | D factually wrong | replace | BI Publisher with a fast formula | BI Publisher | Fast Formula is not a BI Publisher feature |
| 12 | D factually wrong | replace | BI Publisher paired with fast formula logic | BI Publisher | Fast Formula is not a BI Publisher feature |
| 13 | D factually wrong | replace | For BI Publisher, fast formula becomes essential when you need calculated fields, such as FTE, headcount deltas, or age-based filters. | (removed) | Fast Formula is not a BI Publisher feature |
| 14 | D factually wrong | replace | BI Publisher using a fast formula for precise calculations | BI Publisher for precise calculations | Fast Formula is not a BI Publisher feature |
| 15 | D factually wrong | replace | edge cases requiring fast formula | edge cases | Fast Formula is not a BI Publisher feature |

## why-ff-formulas-f-versioning-breaks-custom-fast-formula-logic-in-2027

| # | Category | Action | Before | After | Why |
|---|---|---|---|---|---|
| 1 | A fabricated/unsourced statistic | replace | 19 min read | 7 min read | templated value; 1558 words at 230 wpm |
| 2 | E outdated/impossible date | replace x8 | Custom Fast Formula Logic in 2027 | Custom Fast Formula Logic | nothing 2027-specific in the body |
| 3 | E outdated/impossible date | replace | For 2027 reporting and integrations, make | For reporting and integrations, make | nothing 2027-specific |

## Link repairs (all blog posts, link targets only; text unchanged unless noted)

- fast-formula-examples.html: UNLINKED /table/PAY_PAYROLLS_F (no data page; text kept: PAY_PAYROLLS_F)
- fast-formula-examples.html: UNLINKED /table/CMP_SALARY_F (no data page; text kept: CMP_SALARY_F)
- fast-formula-examples.html: UNLINKED /table/CMP_SALARY_F (no data page; text kept: CMP_SALARY_F)
- hdl-data-loader-guide.html: UNLINKED /table/PER_PERSON_LEGISLATIVE_F (no data page; text kept: PER_PERSON_LEGISLATIVE_F)
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/IRC_CANDIDATES/ -> https://hcm-tables.com/table/IRC_CANDIDATES
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_PEOPLE_F/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/IRC_CANDIDATES/ -> https://hcm-tables.com/table/IRC_CANDIDATES
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_PEOPLE_F/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_PEOPLE_F/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_PEOPLE_F/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ADDRESSES_F/ -> https://hcm-tables.com/table/PER_ADDRESSES_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/HR_LOCATIONS_ALL/ -> https://hcm-tables.com/table/HR_LOCATIONS_ALL
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/HZ_PARTIES/ -> https://hcm-tables.com/table/HZ_PARTIES
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/IRC_CANDIDATES/ -> https://hcm-tables.com/table/IRC_CANDIDATES
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_PEOPLE_F/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- irc-candidates-vs-per-all-people-f-tracking-the-applicant-lifecycle-in-oracle.html: https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_M
- lookup-codes-reference.html: UNLINKED /table/PER_PERSON_LEGISLATIVE_F (no data page; text kept: PER_PERSON_LEGISLATIVE_F)
- lookup-codes-reference.html: UNLINKED /table/PER_PERSON_LEGISLATIVE_F (no data page; text kept: PER_PERSON_LEGISLATIVE_F)
- obiee-assertion-failure-fix.html: /obiee-sql-validator -> /obiee-sql-fixer
- obiee-federation-subject-area-conflicts.html: /obiee-sql-validator -> /obiee-sql-fixer
- obiee-nqserror-27042-fix.html: /obiee-sql-validator -> /obiee-sql-fixer
- obiee-subquery-joins-otbi.html: /obiee-sql-validator -> /obiee-sql-fixer
- obiee-to-oracle-analytics-cloud-migration-guide.html: /blog/otbi-subquery-joins-otbi -> /blog/obiee-subquery-joins-otbi
- oracle-absence-management-tables-configuration-guide.html: UNLINKED /table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- oracle-absence-management-tables-configuration-guide.html: removed nav link /about (no such page)
- oracle-hcm-performance-management-tables-guide.html: removed nav link /about (no such page)
- oracle-hcm-rest-api-integration-guide.html: UNLINKED /table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- oracle-hcm-rest-api-integration-guide.html: UNLINKED /table/PER_POSITIONS_F (no data page; text kept: PER_POSITIONS_F)
- oracle-hcm-rest-api-integration-guide.html: removed nav link /about (no such page)
- oracle-hcm-table-suffixes-explained.html: UNLINKED /table/PER_ALL_PEOPLE_TL (no data page; text kept: PER_ALL_PEOPLE_TL)
- oracle-hcm-table-suffixes-explained.html: UNLINKED /table/PER_PERIODS_OF_SERVICE_B (no data page; text kept: PER_PERIODS_OF_SERVICE_B)
- oracle-hcm-table-suffixes-explained.html: UNLINKED /table/PAY_RUN_RESULTS_F (no data page; text kept: PAY_RUN_RESULTS_F)
- oracle-hcm-table-suffixes-explained.html: UNLINKED /table/PER_POSITIONS_F (no data page; text kept: PER_POSITIONS_F)
- oracle-hcm-table-suffixes-explained.html: UNLINKED /table/PER_PERIODS_OF_SERVICE_B (no data page; text kept: PER_PERIODS_OF_SERVICE_B)
- oracle-recruiting-cloud-tables-data-model.html: removed nav link /about (no such page)
- oracle-workforce-compensation-tables-guide.html: removed nav link /about (no such page)
- otbi-subject-area-guide.html: UNLINKED /table/PER_ABSENCE_ENTRIES (no data page; text kept: PER_ABSENCE_ENTRIES)
- otbi-subject-area-guide.html: UNLINKED /table/CMP_SALARY_F (no data page; text kept: CMP_SALARY_F)
- otbi-subject-area-guide.html: UNLINKED /table/CMP_SALARY_COMPONENTS_F (no data page; text kept: CMP_SALARY_COMPONENTS_F)
- otbi-subject-area-guide.html: UNLINKED /table/HRA_PERFORMANCE_DOCUMENTS (no data page; text kept: HRA_PERFORMANCE_DOCUMENTS)
- otbi-subject-area-guide.html: UNLINKED /table/HRA_GOALS_F (no data page; text kept: HRA_GOALS_F)
- otbi-subject-area-guide.html: UNLINKED /table/HRT_PROFILE_ITEMS_B (no data page; text kept: HRT_PROFILE_ITEMS_B)
- otbi-subject-area-guide.html: UNLINKED /table/PER_SUCCESSION_PLAN_CANDS (no data page; text kept: PER_SUCCESSION_PLAN_CANDS)
- otbi-subject-area-guide.html: UNLINKED /table/WLF_LEARNING_RECORDS (no data page; text kept: WLF_LEARNING_RECORDS)
- otbi-subject-area-guide.html: UNLINKED /table/WLF_COURSES_B (no data page; text kept: WLF_COURSES_B)
- otbi-subject-area-guide.html: UNLINKED /table/BEN_PRTT_ENRT_RSLT_F (no data page; text kept: BEN_PRTT_ENRT_RSLT_F)
- otbi-subject-area-guide.html: UNLINKED /table/PAY_RUN_RESULTS_F (no data page; text kept: PAY_RUN_RESULTS_F)
- otbi-subject-area-guide.html: UNLINKED /table/CMP_SALARY_F (no data page; text kept: CMP_SALARY_F)
- per-all-people-f-complete-guide.html: UNLINKED /table/PAY_RUN_RESULTS_F (no data page; text kept: PAY_RUN_RESULTS_F)
- per-all-people-f-vs-per-all-assignments-f-mapping-the-core-relationship-in.html: UNLINKED https://hcm-tables.com/table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- per-all-people-f-vs-per-all-assignments-f-mapping-the-core-relationship-in.html: UNLINKED https://hcm-tables.com/table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- per-all-people-f-vs-per-all-assignments-f-mapping-the-core-relationship-in.html: UNLINKED https://hcm-tables.com/table/PAY_RUN_RESULTS_F (no data page; text kept: PAY_RUN_RESULTS_F)
- per-all-people-f-vs-per-all-assignments-f-mapping-the-core-relationship-in.html: UNLINKED https://hcm-tables.com/table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS table page)
- per-all-people-f-vs-per-all-assignments-f-which-drives-assignment-security.html: UNLINKED https://hcm-tables.com/table/ANC_ABSENCE_BALANCES_V (no data page; text kept: ANC_ABSENCE_BALANCES_V)
- per-all-people-f-vs-per-all-assignments-f-which-drives-effective-dating-oracle-f.html: https://hcm-tables.com/per_all_people_f/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- per-all-people-f-vs-per-all-assignments-f-which-drives-effective-dating-oracle-f.html: https://hcm-tables.com/per_all_assignments_f/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- per-all-people-f-vs-per-all-assignments-f-which-drives-effective-dating-oracle-f.html: https://hcm-tables.com/per_all_people_f/ -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- per-all-people-f-vs-per-all-assignments-f-which-drives-effective-dating-oracle-f.html: https://hcm-tables.com/per_all_assignments_f/ -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/PER_ALL_PEOPLE_F -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/PER_PERSON_NAMES_F -> https://hcm-tables.com/table/PER_PERSON_NAMES_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/PER_ALL_ASSIGNMENTS_F -> https://hcm-tables.com/table/PER_ALL_ASSIGNMENTS_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/PER_ALL_PEOPLE_F -> https://hcm-tables.com/table/PER_ALL_PEOPLE_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/PER_PERSON_NAMES_F -> https://hcm-tables.com/table/PER_PERSON_NAMES_F
- per-all-people-f-vs-per-person-names-f-why-name-queries-fail-oracle-fusion-hcm-t.html: https://hcm-tables.com/HR_LOCATIONS_ALL -> https://hcm-tables.com/table/HR_LOCATIONS_ALL
- person-assignment-work-relationship-data-model-explained.html: UNLINKED /table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- person-assignment-work-relationship-data-model-explained.html: UNLINKED /table/PER_WORK_RELATIONSHIPS (no data page; text kept: PER_WORK_RELATIONSHIPS)
- person-assignment-work-relationship-data-model-explained.html: UNLINKED /table/PER_POSITIONS_F (no data page; text kept: PER_POSITIONS_F)
- person-assignment-work-relationship-data-model-explained.html: removed nav link /about (no such page)
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_per_abs_entries/ -> https://hcm-tables.com/table/ANC_PER_ABS_ENTRIES
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_abs_plans_f/ -> https://hcm-tables.com/table/ANC_ABSENCE_PLANS_F (text ANC_ABS_PLANS_F -> ANC_ABSENCE_PLANS_F)
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_per_abs_entries/ -> https://hcm-tables.com/table/ANC_PER_ABS_ENTRIES
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_abs_types_f/ -> https://hcm-tables.com/table/ANC_ABSENCE_TYPES_F (text ANC_ABS_TYPES_F -> ANC_ABSENCE_TYPES_F)
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_abs_reasons_f/ -> https://hcm-tables.com/table/ANC_ABSENCE_REASONS_F (text ANC_ABS_REASONS_F -> ANC_ABSENCE_REASONS_F)
- release-26a-redwood-absence-management-schema-shifts-explained-for-hcm-developer.html: https://hcm-tables.com/anc_per_plan_enrollments/ -> https://hcm-tables.com/table/ANC_PER_PLAN_ENROLLMENT (text ANC_PER_PLAN_ENROLLMENTS -> ANC_PER_PLAN_ENROLLMENT)
- sql-query-library.html: UNLINKED /table/ANC_PER_ABS_PLAN_BAL (no data page; text kept: ANC_PER_ABS_PLAN_BAL)
- sql-query-library.html: UNLINKED /table/ANC_ABSENCE_TYPES_B (no data page; text kept: ANC_ABSENCE_TYPES_B)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PER_POSITIONS_F (no data page; text kept: PER_POSITIONS_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PER_PERSON_LEGISLATIVE_F (no data page; text kept: PER_PERSON_LEGISLATIVE_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PER_ASSIGNMENT_EXTRA_INFO_F (no data page; text kept: PER_ASSIGNMENT_EXTRA_INFO_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PAY_RUN_RESULTS_F (no data page; text kept: PAY_RUN_RESULTS_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PAY_PAYROLLS_F (no data page; text kept: PAY_PAYROLLS_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/CMP_SALARY_F (no data page; text kept: CMP_SALARY_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/CMP_SALARY_COMPONENTS_F (no data page; text kept: CMP_SALARY_COMPONENTS_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/CMP_PLAN_ENROLLMENT (no data page; text kept: CMP_PLAN_ENROLLMENT)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/BEN_PRTT_ENRT_RSLT_F (no data page; text kept: BEN_PRTT_ENRT_RSLT_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/HRA_GOALS_F (no data page; text kept: HRA_GOALS_F)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/HRA_PERFORMANCE_DOCUMENTS (no data page; text kept: HRA_PERFORMANCE_DOCUMENTS)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/PER_SUCCESSION_PLAN_CANDS (no data page; text kept: PER_SUCCESSION_PLAN_CANDS)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/HRT_PROFILE_ITEMS_B (no data page; text kept: HRT_PROFILE_ITEMS_B)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/WLF_LEARNING_RECORDS (no data page; text kept: WLF_LEARNING_RECORDS)
- top-50-oracle-fusion-hcm-tables.html: UNLINKED /table/WLF_COURSES_B (no data page; text kept: WLF_COURSES_B)
