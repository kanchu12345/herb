CREATE DATABASE IF NOT EXISTS `asani_first_win`;
USE `asani_first_win`;

CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `first_name` varchar(100) NOT NULL,
  `last_name` varchar(100) NOT NULL,
  `nic` varchar(20) NOT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `address` text NOT NULL,
  `parent_id` int DEFAULT NULL,
  `position` enum('left','right') NOT NULL,
  `status` int NOT NULL DEFAULT '0',
  `password` varchar(255) NOT NULL,
  `sponsor_id` int DEFAULT NULL,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);

CREATE TABLE `tree` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `parent` int NOT NULL,
  `u_left` int DEFAULT '0',
  `u_right` int DEFAULT '0',
  PRIMARY KEY (`id`)
);

CREATE TABLE `points` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `left_points` int NOT NULL DEFAULT '0',
  `right_points` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
);

CREATE TABLE `income` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `current_bal` decimal(10,2) NOT NULL DEFAULT '0.00',
  `total_income` decimal(10,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`)
);

CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `courier_charge` decimal(10,2) NOT NULL DEFAULT '0.00',
  `point_value` int DEFAULT '1',
  PRIMARY KEY (`id`)
);

INSERT INTO `products` (`name`, `price`, `courier_charge`, `point_value`) VALUES
('20 Packets (25g) Garlic Bites', 1200.00, 400.00, 1),
('10 Packets (50g) Garlic Bites', 2400.00, 0.00, 1);

CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `product_id` int NOT NULL,
  `bank_slip_image` varchar(255) NOT NULL,
  `status` enum('pending','approved','rejected') DEFAULT 'pending',
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);
