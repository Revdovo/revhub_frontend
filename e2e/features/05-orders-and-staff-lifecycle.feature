Feature: Orders Tracking, Inventory Holds and Staff Lifecycle (UC-04, UC-05, UC-06)
  As a customer or RevHub staff member
  I want to track order status, check VIN inventory, and advance handover stages
  So that paperwork and vehicle delivery are transparent

  Scenario: Customer views orders list after placing an order
    Given I am signed in as "customer@revhub.vn"
    And I have a pending deposit order "ord-e2e-1"
    When I navigate to "/orders"
    Then the page body should contain "REV-2026-E2E001"

  Scenario: Customer inspects order detail page and sees VIN and status steps
    Given I am signed in as "customer@revhub.vn"
    And I have a pending deposit order "ord-e2e-1"
    When I navigate to "/orders/ord-e2e-1"
    Then the page body should contain "REV-2026-E2E001"
    And the page body should contain "RVH26E2EVIN000001"

  Scenario: Seller signs in and accesses staff portal
    Given I am signed in as "seller@revhub.vn"
    When I navigate to "/staff"
    Then the staff portal should load without unauthorized errors

  Scenario: Seller views VIN inventory list in staff portal
    Given I am signed in as "seller@revhub.vn"
    When I navigate to "/staff/seller/inventory"
    Then the page body should contain "RVH26E2EVIN000001"

  Scenario: Staff advances deposited order through handover to COMPLETED
    Given I am signed in as "seller@revhub.vn"
    And I have a deposited order "ord-e2e-1"
    When the staff advances order "ord-e2e-1" status to "COMPLETED"
    Then the order "ord-e2e-1" status should become "COMPLETED"
