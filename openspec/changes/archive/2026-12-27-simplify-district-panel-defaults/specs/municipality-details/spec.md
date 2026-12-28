## MODIFIED Requirements

### Requirement: How a municipality votes
The Voting tab SHALL show the municipality's presidential results from 2012
on: Democratic and Republican votes, the Democratic two-party share, and the
PVI for each year that has one. It SHALL also show the latest result in each
of the municipality's districts and link to each district's full history. It
SHALL state that those results are district-wide, not results within the
municipality.

#### Scenario: Presidential trend
- **WHEN** the user opens the Voting tab for a town
- **THEN** a table shows the town's 2012, 2016, 2020, and 2024 presidential votes and Democratic share, and its PVI for 2016, 2020, and 2024

#### Scenario: Legislative results for a split city
- **WHEN** the user opens the Voting tab for a city split among several State Representative districts
- **THEN** each district's latest election appears with its candidates and percentages, labeled as a district-wide result, with a link that opens that district's Overview, where its election history is
