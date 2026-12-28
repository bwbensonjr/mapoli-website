# Spec Delta

## ADDED Requirements

### Requirement: Vote shares are whole percentages
Wherever the atlas shows a candidate's share of the vote, it SHALL show a
whole percentage with no decimal places, rounded to the nearest percent. A
share above 0 that rounds to 0 SHALL read "<1%", and a share below 100% that
rounds to 100 SHALL read ">99%". Population, demographic, and presidential
shares SHALL keep their current formats.

#### Scenario: Uncontested winner
- **WHEN** a candidate won with every vote
- **THEN** their share reads "100%", not "100.0%"

#### Scenario: Contested race
- **WHEN** the winner had 54.3% of the vote and the runner-up 45.7%
- **THEN** the shares read "54%" and "46%"

#### Scenario: Nearly unopposed
- **WHEN** the winner had 99.6% of the vote against a write-in with 0.4%
- **THEN** the shares read ">99%" and "<1%"

#### Scenario: Every place a vote share appears
- **WHEN** the user views a district's election history, a latest-election summary in a district or municipality overview, or the office table's winner share column
- **THEN** every candidate vote share is a whole percentage

#### Scenario: Sorting is not affected by rounding
- **WHEN** the office table is sorted by winner share and two winners show "62%" with shares of 62.4% and 61.8%
- **THEN** the 62.4% winner sorts above the 61.8% winner in descending order
