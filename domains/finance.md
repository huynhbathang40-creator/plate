# Finance: public companies
Last checked: 2026-12-30. Not used in a project yet.

This pack supports analysis for a portfolio. It is not investment advice, and a project never tells the reader to buy or
sell.

## Decisions people make
Roles are assumptions until someone in the industry confirms them.
- A finance manager compares the company's margins with its peers.
- An analyst decides which company or cost line deserves a closer look.

## Common KPIs
| KPI | Formula | Good direction | Source |
|---|---|---|---|
| Operating margin | income from operations / net revenues | Up | [SEC guide](https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements) |
| Debt-to-equity | total liabilities / shareholders' equity | Depends on the industry | [SEC guide](https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements) |
| Working capital | current assets - current liabilities | Depends on the industry | [SEC guide](https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements) |
| Inventory turnover | cost of sales / average inventory | Usually up | [SEC guide](https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements) |
| P/E ratio | price per share / earnings per share | Neither; it compares price with earnings | [SEC guide](https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements) |
| Revenue growth | (revenue - revenue a year earlier) / revenue a year earlier | Up | Standard calculation |

## Public data
| Dataset | Owner | What one row is | Link |
|---|---|---|---|
| Company facts | SEC EDGAR | One reported value for one company, tag and period | [EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) |
| Frames | SEC EDGAR | One value per company for one tag and period | [EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) |

The EDGAR data APIs are free and need no key. They do not allow calls from a web page, so a script downloads the file
first and the app opens the saved CSV.

## Traps
1. **Fiscal years differ.** A calendar period in `frames` may cover different months for each company. Check the start and
   end dates.
2. **Tags differ.** Companies may report the same idea under different tags, and the APIs leave out company-specific tags.
   A missing value may be reported under another name.
3. **One moment or a whole period.** The balance sheet shows one date; the income statement and cash flow cover a period.
   Use an average balance when you combine them.
4. **Restated values.** The same period can appear in several filings. Choose one rule, such as the latest filing, and
   write it down.
5. **P/E with a loss means nothing.** Show "Not meaningful", never a negative ratio.
6. **Peers must be comparable.** Say why each company is in the group.
7. **Read the footnotes and management's discussion** before explaining a change.

## Installed plugins that can help
`financial-analysis` (comparable companies, DCF, spreadsheet audit), `equity-research`, `earnings-reviewer` and
`market-researcher`. Many of their data connections need a paid subscription. Without one, use EDGAR. Recalculate their
numbers like any others.

## Example questions
- Which cost line explains the difference in operating margin between three competitors?
- Is revenue growth turning into cash?
- Which company in the peer group changed most in five years, and in which quarter did it start?

## Not sure
- Rate limits and header rules for EDGAR scripts. Check the SEC developer pages before downloading in bulk.
