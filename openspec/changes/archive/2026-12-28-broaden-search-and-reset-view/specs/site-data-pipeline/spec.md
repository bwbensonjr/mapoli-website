## ADDED Requirements

### Requirement: Former members for each district
For each current district, the pipeline SHALL publish every person other than
the incumbent who won a general or special election held under that
district's name, newest first. Each SHALL include the name, party, the dates
of the first and last elections they won, and whether any of those wins was
under the current boundaries.

#### Scenario: Former State Representative
- **WHEN** the pipeline builds the 37th Middlesex State Representative district
- **THEN** its former members include James B. Eldridge, with his first and last winning elections in 2002 and 2006, marked as won only under earlier boundaries

#### Scenario: Incumbent is not a former member
- **WHEN** a district's incumbent also won earlier elections for that district
- **THEN** the incumbent does not appear among its former members

#### Scenario: Separate stints are one entry
- **WHEN** a person won a district, lost it, and later won it again
- **THEN** they appear once among its former members, with their first and last winning elections
