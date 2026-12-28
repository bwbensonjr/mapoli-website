# Spec Delta

## MODIFIED Requirements

### Requirement: Data sources and freshness are shown
The atlas SHALL credit its data sources (ma-election-db, the U.S. Census
American Community Survey, MassGIS geometry, the MassGIS geocoding service,
and the basemap provider). It SHALL also show the date of the latest
election in the data and the date the data was built, read from the
manifest.

#### Scenario: Visitor checks freshness
- **WHEN** a visitor opens the atlas's about or sources view
- **THEN** it lists the data sources and shows the latest election date and build date from the deployed manifest

#### Scenario: Geocoder credited
- **WHEN** a visitor opens the sources view
- **THEN** it credits the MassGIS geocoding service for address search and says that address text is sent to it
