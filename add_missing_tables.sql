CREATE TABLE IF NOT EXISTS `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `point_value` decimal(10,2) NOT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `courier_charge` decimal(10,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `products` (`name`, `price`, `point_value`, `image_url`, `courier_charge`) VALUES
('Garlic Bites - Standard Pack', 2500.00, 10.00, 'https://via.placeholder.com/300x200?text=Garlic+Bites+Standard', 350.00),
('Garlic Bites - Premium Pack', 4500.00, 20.00, 'https://via.placeholder.com/300x200?text=Garlic+Bites+Premium', 350.00);

CREATE TABLE IF NOT EXISTS `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `product_id` int NOT NULL,
  `sponsor_id` varchar(200) NOT NULL,
  `position` varchar(50) NOT NULL,
  `total_amount` decimal(10,2) NOT NULL,
  `bank_slip_url` varchar(255) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
