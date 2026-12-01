import { Router } from "express";
import authorize from "../../middlewares/authorize.js";
import { ROLES } from "../../constants/roles.js";
import {
  createOrder,
  getMyOrdersController,
  getOrderDetailsController,
  markOrderProcessingController,
  markOrderReadyForPickupController,
  confirmOrderReceivedController,
  confirmOrderHandoverController
} from "./order.controller.js";
import { protect } from "../../middlewares/protect.js";

const router = Router();
const sellerAccess = authorize(ROLES.OWNER, ROLES.ADMIN);

router.post(
    "/",
    protect, 
    createOrder
);

router.get(
    "/my-orders", 
    protect, 
    getMyOrdersController
);

router.get(
    "/:orderId", 
    protect, 
    getOrderDetailsController
);

router.patch(
  "/:orderId/processing",
  protect,
  sellerAccess,
  markOrderProcessingController,
);

router.patch(
  "/:orderId/ready-for-pickup",
  protect,
  sellerAccess,
  markOrderReadyForPickupController,
);

router.patch(
  "/:orderId/confirm-received",
  protect,
  confirmOrderReceivedController
);

router.patch(
  "/:orderId/confirm-handover",
  protect,
  sellerAccess,
  confirmOrderHandoverController,
);

export default router;
