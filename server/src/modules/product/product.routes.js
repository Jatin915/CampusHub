import { Router } from "express";

import {
  createProductController,
  getMarketplaceProductsController,
  getProductDetailsController,
  addProductImagesController
} from "./product.controller.js";

import { protect } from "../../middlewares/protect.js";
import authorize from "../../middlewares/authorize.js";
import { ROLES } from "../../constants/roles.js";
import upload from "../../middlewares/upload.js";

const router = Router();

router.post(
  "/",
  protect,
  authorize(ROLES.ADMIN, ROLES.OWNER),
  upload.array("images", 5),
  createProductController,
);

router.get(
  "/",
  protect,
  authorize(ROLES.STUDENT, ROLES.ADMIN, ROLES.OWNER),
  getMarketplaceProductsController,
);

router.get(
  "/:productId",
  protect,
  authorize(ROLES.STUDENT, ROLES.ADMIN, ROLES.OWNER),
  getProductDetailsController,
);

router.patch(
  "/:productId/images",
  protect,
  authorize(ROLES.ADMIN, ROLES.OWNER),
  upload.array("images", 5),
  addProductImagesController,
);

export default router;