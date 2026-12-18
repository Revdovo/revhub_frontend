Feature: Online Deposit Checkout and Local Payment Verification (UC-03)
  As an authenticated customer
  I want to place a deposit order for a motorbike variant and complete payment
  So that a specific VIN is reserved for me

  Scenario: Customer opens checkout page for Honda Vision 2026
    Given I am signed in as "customer@revhub.vn"
    When I navigate to "/checkout/m-vision-1"
    Then the page body should contain "Honda Vision 2026"

  Scenario: Checkout page shows deposit amount configuration
    Given I am signed in as "customer@revhub.vn"
    When I navigate to "/checkout/m-vision-1"
    Then the page body should contain "2.000.000"

  Scenario: Customer submits checkout form and receives pending deposit order
    Given I am signed in as "customer@revhub.vn"
    When I submit a deposit order for "m-vision-1" via the checkout flow
    Then an order with status "PENDING" should exist in my orders list

  Scenario: Customer completes local demo payment and order transitions to DEPOSITED
    Given I am signed in as "customer@revhub.vn"
    And I have a pending deposit order "ord-e2e-1"
    When I navigate to "/payment-demo/ord-e2e-1"
    And I confirm the local demo deposit payment
    Then the order "ord-e2e-1" status should become "DEPOSITED"

  Scenario: Customer cancels a pending order before payment
    Given I am signed in as "customer@revhub.vn"
    And I have a pending deposit order "ord-e2e-1"
    When I cancel the pending order "ord-e2e-1"
    Then the order "ord-e2e-1" status should become "CANCELLED"
