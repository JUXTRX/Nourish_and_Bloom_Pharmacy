# ONLINE SHOP SYSTEM
## Project Requirements Document

**Document Type:** Initial System Requirements  
**Project:** E-Commerce / Online Shopping System  
**Status:** Draft

---

# 1. Introduction

The purpose of this project is to develop an online shopping platform that enables customers to browse products, make purchases and complete payments online. The system will also provide an administrative interface through which the company can manage products, inventory, orders, payments and sales.

# 2. Functional Requirements

Functional requirements describe the operations and services the system must provide.

## 2.1 Customer-Facing Requirements

1. **Homepage**
   - Display the company logo, name and branding.
   - Display featured products and promotions.
   - Provide easy navigation to different sections of the website.

2. **Product Catalogue**
   - Display all available products.
   - Organise products into categories.
   - Display product images, names, descriptions and prices.
   - Indicate product availability.

3. **Product Search**
   - Allow customers to search for products by name.
   - Allow customers to filter products by category and price.

4. **Product Details**
   - Display detailed product information.
   - Display multiple product images where available.
   - Show product pricing and stock availability.

5. **Shopping Cart**
   - Allow customers to add products to their cart.
   - Allow customers to remove products.
   - Allow customers to update product quantities.
   - Automatically calculate the order total.

6. **Checkout**
   - Collect customer information.
   - Collect delivery address and contact details.
   - Display an order summary before payment.
   - Allow customers to confirm their orders.

7. **Customer Orders**
   - Generate a unique order reference.
   - Display order confirmation after successful checkout.
   - Allow customers to check their order status.

8. **Contact and Support**
   - Display company contact information.
   - Provide customer support communication channels.
   - Display the company's physical location where applicable.

## 2.2 Payment Requirements

The system must:

- Support M-Pesa payments.
- Support Visa and Mastercard payments.
- Integrate with secure payment service providers.
- Automatically verify payment transactions.
- Generate transaction references.
- Track payment statuses (Pending, Successful, Failed).
- Prevent duplicate payment processing.
- Associate payments with their respective orders.

## 2.3 Administrative Requirements

The system must provide a secure administration dashboard.

1. **Administrator Authentication**
   - Secure administrator login.
   - Password protection.
   - Role-based access where multiple administrators exist.

2. **Product Management**
   - Add new products.
   - Edit existing products.
   - Delete or deactivate products.
   - Upload and manage product images.
   - Update product prices and descriptions.

3. **Inventory Management**
   - Update product stock quantities.
   - Track available stock.
   - Prevent orders for unavailable products.
   - Provide low-stock notifications.

4. **Order Management**
   - View customer orders.
   - View order details.
   - Update order statuses.
   - Track pending, processed, shipped and completed orders.
   - Cancel orders where applicable.

5. **Payment Management**
   - View payment transactions.
   - Monitor payment statuses.
   - View transaction references.
   - Reconcile payments with orders.

6. **Category Management**
   - Create product categories.
   - Edit existing categories.
   - Delete or deactivate categories.

7. **Sales and Reporting**
   - View total sales.
   - View total orders.
   - Generate sales reports.
   - Monitor popular products.
   - View revenue summaries.

# 3. Non-Functional Requirements

These define the quality, performance and operational standards of the system.

1. **Security**
   - Protect customer and business information.
   - Use HTTPS encryption.
   - Secure user authentication.
   - Validate and sanitise user inputs.
   - Protect against common web vulnerabilities.
   - Never store raw payment card details.

2. **Performance**
   - Ensure fast page loading.
   - Optimise product images.
   - Handle multiple users accessing the platform.

3. **Responsiveness**
   - Support desktop computers.
   - Support smartphones.
   - Support tablets.
   - Provide consistent functionality across modern browsers.

4. **Availability**
   - Ensure the website is accessible to customers.
   - Minimise system downtime.

5. **Usability**
   - Provide simple and intuitive navigation.
   - Make the purchasing process straightforward.
   - Provide clear error and success messages.

6. **Scalability**
   - Support future increases in products, customers and transactions.
   - Allow additional features to be integrated.

7. **Reliability**
   - Maintain accurate order and payment records.
   - Prevent loss or duplication of transactions.
   - Handle failed transactions appropriately.

8. **Maintainability**
   - Use organised and documented source code.
   - Support future updates and improvements.

9. **Backup and Recovery**
   - Perform regular database backups.
   - Provide a database recovery mechanism.

# 4. Essential Website Pages

The online shopping platform should contain the following pages:

1. Homepage
2. Shop / Product Catalogue
3. Product Details
4. Shopping Cart
5. Checkout
6. Payment
7. Order Confirmation
8. Contact Us
9. About Us
10. Privacy Policy
11. Terms and Conditions
12. Delivery and Returns Policy
13. Administrator Login
14. Administrator Dashboard

# 5. Business Requirements and Information to Collect

The following information must be obtained from the company before development begins.

1. Company name and business description.
2. Products and services offered.
3. Product categories.
4. Product names, descriptions and prices.
5. Product images.
6. Existing company logo and brand colours.
7. Accepted payment methods.
8. Delivery arrangements and delivery charges.
9. Physical collection arrangements, if available.
10. Return, refund and exchange policies.
11. Customer support contacts.
12. Website domain and hosting arrangements.
13. Number of administrators who will manage the platform.
14. Existing inventory management procedures.
15. Required sales and business reports.

# 6. Proposed User Roles

The system should support the following roles:

| User Role | Responsibilities |
|---|---|
| Customer | Browse products, place orders and make payments. |
| Administrator | Manage products, inventory, orders and sales. |
| Super Administrator | Manage administrators and system-wide settings, if required. |

# 7. Initial Project Deliverables

The expected project deliverables include:

- A functional and responsive online shopping website.
- A product catalogue and shopping cart.
- Secure checkout and payment integration.
- An administrative dashboard.
- Product and inventory management.
- Order and payment management.
- Sales reporting.
- Database implementation.
- System testing and deployment.
- Technical documentation.

---

**Note:** This is an initial requirements document. The final system requirements will be confirmed after discussions with the company and clarification of its business operations.

