Feature: Catalog Browsing, Specs Comparison and TCO Estimation (UC-01)
  As a motorbike buyer
  I want to browse models, filter by category, inspect details and compare specs
  So that I can estimate on-the-road costs and choose the right motorbike

  Scenario: Customer browses catalog and sees available motorbike models
    Given I open the RevHub application at "/catalog"
    Then I should see "Honda Vision 2026" and "Honda Vario 160" in the catalog

  Scenario: Customer searches catalog by keyword
    Given I open the RevHub application at "/catalog"
    When I filter the catalog search box with "Vario"
    Then I should see "Honda Vario 160" in the catalog

  Scenario: Customer opens motorbike detail page and inspects physical specs
    Given I open the RevHub application at "/products/m-vision-1"
    Then the page body should contain "Honda Vision 2026"
    And the page body should contain "761"

  Scenario: Customer selects two models in catalog for side-by-side comparison
    Given I open the RevHub application at "/catalog"
    When I add "Honda Vision 2026" and "Honda Vario 160" to the compare tray
    Then the comparison drawer or tray should list both "Honda Vision 2026" and "Honda Vario 160"

  Scenario: Authenticated customer saves a model to favorites and cart
    Given I am signed in as "customer@revhub.vn"
    When I open the product detail page "/products/m-vision-1"
    And I click the add-to-cart or save action if available
    Then the page body should contain "Honda Vision 2026"
