# mapoli 

A Massachusetts legislative district atlas

## Goals 

- Experiment with alternative approaches to presenting the information
  from the mapoli.us website.
- Look at using a single page approach with a map and detail tabs that
  change based on what is selected and being viewed.
- The website still needs to be served from GitHub pages.
- Geometries
  - Precincts
  - City/Town
  - State Representative
  - State Senate
  - Governor's Council
  - U.S. House
- In addition to the legislative district views, there should also be
  a city/town view for each of the 351 Massachusetts cities and towns.
- It should be possible to view similar types of detail to what is
  currently shown in the "All Districts" and district-based views, but
  it should be easier to add viewable overlays to see how city/towns,
  precincts, or another office's districts overlap.

## Architecture 

- Do not use R, but rather Leaflet and more mainstream website tools and libraries.
- Prefer a clean representation of the data from a change-driven data pipeline
- A clean, data-driven user interface design optimized for answering user questions.

## Use cases/user questions 

- Who are the legislators representing a particular municipality or
  address?
- What is the legislative history and partisan lean (PVI) of a
  legislative district or municipality?
- What are the State Representative districts for the City of Boston.
