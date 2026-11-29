import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";

import {
  createProduct,
  getMarketplaceProducts,
  getProductDetails,
  addProductImages
} from "./product.service.js";

export const createProductController = asyncHandler(async (req, res) => {
  const product = await createProduct({
    name: req.body.name,
    description: req.body.description,
    price: req.body.price,
    categoryId: req.body.categoryId,
    quantity: req.body.quantity,
    condition: req.body.condition,

    images: req.files || [],

    sellerId: req.user._id,
    collegeId: req.user.college,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, "Product created successfully.", product));
});

export const addProductImagesController = asyncHandler(async (req, res) => {
  const product = await addProductImages({
    productId: req.params.productId,
    collegeId: req.user.college,
    userId: req.user._id,
    userRole: req.user.role,
    images: req.files || [],
  });

  return res
    .status(200)
    .json(new ApiResponse(200, "Product images added successfully.", product));
});

export const getMarketplaceProductsController = asyncHandler(
  async (req, res) => {
    const result = await getMarketplaceProducts({
      collegeId: req.user.college,
      page: req.query.page,
      limit: req.query.limit,
      sort: req.query.sort,
      categoryId: req.query.categoryId,
      search: req.query.search,
      minPrice: req.query.minPrice,
      maxPrice: req.query.maxPrice,
      condition: req.query.condition,
    });

    return res
      .status(200)
      .json(new ApiResponse(200, "Products fetched successfully.", result));
  },
);

export const getProductDetailsController = asyncHandler(async (req, res) => {
  const product = await getProductDetails({
    productId: req.params.productId,
    collegeId: req.user.college,
  });

  return res
    .status(200)
    .json(
      new ApiResponse(200, "Product details fetched successfully.", product),
    );
});
