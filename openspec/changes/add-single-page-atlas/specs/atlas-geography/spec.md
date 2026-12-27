# Spec Delta

## Purpose

Defines the six map layers the atlas draws and how they relate. Every layer is
built from the same precinct pieces, so boundaries coincide across layers and
overlap questions are answered by lookup, not by computing shapes in the
browser.

## ADDED Requirements

### Requirement: Six layers built from precinct pieces
The pipeline SHALL publish six layers: precincts, cities and towns, State
Representative, State Senate, Governor's Council, and U.S. House. Every
feature outside the precinct layer SHALL be the union of the precinct pieces
assigned to it, so every boundary in any layer is also a precinct boundary.

#### Scenario: Feature counts
- **WHEN** the layers are built from the 2021 redistricting data
- **THEN** there is one precinct feature per piece in the precinct-to-district table, and there are 351 cities and towns, 160 State Rep, 40 State Senate, 8 Governor's Council, and 9 U.S. House districts

#### Scenario: Boundaries shared across layers
- **WHEN** a town boundary and a State Rep district boundary follow the same line
- **THEN** both layers draw that line with identical coordinates, with no gap or sliver between them

### Requirement: Each precinct piece belongs to one feature per layer
Every precinct piece SHALL belong to exactly one city or town and exactly one
district of each office. Every city, town, and current district SHALL contain
at least one piece. Otherwise the build SHALL fail, naming the records
involved.

#### Scenario: Precinct piece without a Senate district
- **WHEN** a precinct piece has no State Senate assignment and is not a listed known gap
- **THEN** the build fails and names the piece

#### Scenario: District without precincts
- **WHEN** a current district has no precinct pieces assigned to it
- **THEN** the build fails and names the district

### Requirement: Layers are ready for web maps
The layers SHALL use longitude and latitude (WGS 84) coordinates and SHALL be
simplified for display. Simplification SHALL keep shared borders identical in
every layer, SHALL NOT drop any feature, and SHALL NOT open gaps or create
overlaps between neighboring features.

#### Scenario: Small precinct piece survives simplification
- **WHEN** a precinct piece smaller than the simplification tolerance is simplified
- **THEN** it is still present, with nonzero area

#### Scenario: Senate layer over the town layer
- **WHEN** the State Senate layer is drawn over the town layer at any zoom level
- **THEN** each Senate boundary that follows a town line lies exactly on it

### Requirement: Derived districts match the official boundaries
For each current district, the area of the precinct-derived boundary SHALL be
within 1% of the area of ma-election-db's official 2021 district geometry,
measured before simplification. Otherwise the build SHALL fail, unless the
difference is caused by a listed known gap, which the build reports.

#### Scenario: Chelmsford precincts 5A and 5B
- **WHEN** the swapped Chelmsford 5A and 5B assignments push Second and Sixteenth Middlesex outside the 1% tolerance, and the gap is listed
- **THEN** the build continues and reports both districts with their area differences

#### Scenario: New mismatch
- **WHEN** a district's derived area differs from its official area by more than 1% and no listed gap explains it
- **THEN** the build fails and names the district with both areas

### Requirement: Every feature has a label point
Every feature in every layer SHALL have a label point that lies inside the
feature, including concave and multi-part features.

#### Scenario: Concave district
- **WHEN** a district's center of mass falls outside its boundary
- **THEN** its label point is still inside the district

### Requirement: Population-weighted overlaps between layers
For every pair of the five non-precinct layers, the pipeline SHALL publish
each overlapping pair of features with:

- the number of precinct pieces they share
- the population of those pieces
- that population as a share of each feature's population

#### Scenario: State Rep districts in Boston
- **WHEN** the town and State Rep overlaps are looked up for Boston
- **THEN** they list the 16 State Rep districts with precincts in Boston, each with its share of Boston's population and the share of the district's population that lives in Boston

#### Scenario: Shares add up
- **WHEN** a feature's population shares across the features of another layer are added together
- **THEN** they total 100% to within rounding, or the build fails and names the feature
