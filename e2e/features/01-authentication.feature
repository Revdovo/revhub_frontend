Feature: Authentication and Route Access Control (UC-01..UC-06)
  As a RevHub visitor or customer
  I want to sign in, register, and have protected routes guarded
  So that my orders and profile stay secure

  Scenario: Guest visits home page and sees sign-in action
    Given I open the RevHub application at "/"
    Then the page body should contain "RevHub"

  Scenario: Customer opens login modal and signs in successfully
    Given I open the RevHub application at "/account"
    When I sign in through the UI as "customer@revhub.vn" with password "Password123!"
    Then I should be authenticated as "E2E CUSTOMER"

  Scenario: Customer enters wrong password and sees an error alert
    Given I open the RevHub application at "/account"
    When I attempt to sign in as "customer@revhub.vn" with password "WrongPass1!"
    Then I should see an authentication error message

  Scenario: Unauthenticated guest navigating to /orders is blocked by CustomerRouteGuard
    Given I open the RevHub application at "/orders"
    Then I should see the login prompt instead of private orders

  Scenario: Customer signs out and loses access to protected cart page
    Given I am signed in as "customer@revhub.vn"
    When I sign out from the application
    And I navigate to "/cart"
    Then I should see the login prompt instead of private orders
