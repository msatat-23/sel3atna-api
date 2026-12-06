/*
  Warnings:

  - You are about to alter the column `quantity` on the `order_item` table. The data in that column could be lost. The data in that column will be cast from `Integer` to `Decimal(12,3)`.
  - You are about to alter the column `min_order_quantity` on the `product` table. The data in that column could be lost. The data in that column will be cast from `Integer` to `Decimal(12,3)`.

*/
-- AlterTable
ALTER TABLE "order_item" ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(12,3);

-- AlterTable
ALTER TABLE "product" ALTER COLUMN "min_order_quantity" SET DATA TYPE DECIMAL(12,3);
