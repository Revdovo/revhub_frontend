Feature: AI Advisor Chatbot and Ergonomic Guidance (UC-02)
  As a customer shopping for a motorbike
  I want to chat with the RevHub AI advisor about height, budget, and different riders
  So that I receive natural and accurate recommendations

  Scenario: Chatbot floating button is visible on customer pages
    Given I open the RevHub application at "/catalog"
    Then the AI chat launcher button should be visible

  Scenario: Customer opens chatbot panel and sees welcome interface
    Given I am signed in as "customer@revhub.vn"
    When I open the AI chat widget
    Then the chat panel should be visible

  Scenario: Customer asks AI advisor for a scooter recommendation
    Given I am signed in as "customer@revhub.vn"
    When I open the AI chat widget
    And I send the chat message "Tôi cao 1m65, muốn tìm xe tay ga đi làm"
    Then the chat panel should display "Honda Vision 2026"

  Scenario: Customer switches rider profile mid-conversation for another family member
    Given I am signed in as "customer@revhub.vn"
    When I open the AI chat widget
    And I send the chat message "Giờ tìm giúp chồng tôi cao 1m78"
    Then the chat panel should display "đã cập nhật hồ sơ người lái mới"

  Scenario: Chatbot handles out-of-scope query gracefully without XML leaks
    Given I am signed in as "customer@revhub.vn"
    When I open the AI chat widget
    And I send the chat message "Xe này có bay lên trời được không?"
    Then the chat panel should not contain raw XML tags
