import Product from "./product.model.js";
import Category from "../categories/category.model.js";
import ApiError from "../../utils/ApiError.js";
import { PRODUCT_CONDITION_VALUES } from "./product.constants.js";
import mongoose from "mongoose";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../../utils/cloudinary.utils.js";

export const createProduct = async ({
  name,
  description,
  price,
  categoryId,
  quantity,
  condition,
  sellerId,
  collegeId,
  images = [],
}) => {
  // -----------------------------
  // Basic validation
  // -----------------------------

  if (!name?.trim()) {
    throw new ApiError(400, "Product name is required.");
  }

  if (!description?.trim()) {
    throw new ApiError(400, "Product description is required.");
  }

  if (price === undefined || price === null) {
    throw new ApiError(400, "Product price is required.");
  }

  if (price < 0) {
    throw new ApiError(400, "Product price cannot be negative.");
  }

  if (!categoryId) {
    throw new ApiError(400, "Product category is required.");
  }

  // -----------------------------
  // Validate condition
  // -----------------------------

  if (condition && !PRODUCT_CONDITION_VALUES.includes(condition)) {
    throw new ApiError(400, "Invalid product condition.");
  }

  // -----------------------------
  // Validate category
  // -----------------------------
  // Category must:
  // 1. Exist
  // 2. Belong to seller's college
  // 3. Be active
  // -----------------------------

  const category = await Category.findOne({
    _id: categoryId,
    college: collegeId,
    isActive: true,
  });

  if (!category) {
    throw new ApiError(404, "Category not found or inactive.");
  }

  // -----------------------------
  // Upload images to Cloudinary
  // -----------------------------

  if (!Array.isArray(images) || images.length > 5) {
    throw new ApiError(400, "Maximum 5 product images are allowed.");
  }

  const uploadedImages = [];

  try {
    for (const image of images) {
      const uploadedImage = await uploadToCloudinary(
        image.buffer,
        "campushub/products",
      );

      uploadedImages.push(uploadedImage);
    }

    // -----------------------------
    // Create product
    // -----------------------------

    const product = await Product.create({
      name: name.trim(),
      description: description.trim(),
      price,
      category: category._id,
      college: collegeId,
      seller: sellerId,
      quantity: quantity ?? 1,
      condition: condition ?? "GOOD",
      images: uploadedImages,
    });

    return product;
  } catch (error) {
    // Cleanup uploaded images if product creation fails
    await Promise.allSettled(
      uploadedImages.map((image) => deleteFromCloudinary(image.publicId)),
    );

    throw error;
  }
};

const parsePrice = (value, fieldName) => {
  if (value === undefined || value === "") return undefined;

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new ApiError(400, `Invalid ${fieldName}.`);
  }

  return parsed;
};

export const getMarketplaceProducts = async ({
  collegeId,
  page = 1,
  limit = 12,
  sort = "newest",
  categoryId,
  search,
  minPrice,
  maxPrice,
  condition,
}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageLimit = Math.min(50, Math.max(1, Number(limit) || 12));

  const sortOptions = {
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
  };

  const sortBy = sortOptions[sort] || sortOptions.newest;

  const filter = {
    college: collegeId,
    isActive: true,
    quantity: { $gt: 0 },
  };

  // Category filter
  if (categoryId) {
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      throw new ApiError(400, "Invalid category ID.");
    }

    filter.category = categoryId;
  }

  // Search by product name
  if (search?.trim()) {
    const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    filter.name = {
      $regex: escapedSearch,
      $options: "i",
    };
  }

  // Price filters
  const minimumPrice = parsePrice(minPrice, "minimum price");
  const maximumPrice = parsePrice(maxPrice, "maximum price");

  if (
    minimumPrice !== undefined &&
    maximumPrice !== undefined &&
    minimumPrice > maximumPrice
  ) {
    throw new ApiError(400, "Minimum price cannot exceed maximum price.");
  }

  if (minimumPrice !== undefined || maximumPrice !== undefined) {
    filter.price = {};

    if (minimumPrice !== undefined) {
      filter.price.$gte = minimumPrice;
    }

    if (maximumPrice !== undefined) {
      filter.price.$lte = maximumPrice;
    }
  }

  // Condition filter
  if (condition) {
    if (!PRODUCT_CONDITION_VALUES.includes(condition)) {
      throw new ApiError(400, "Invalid product condition.");
    }

    filter.condition = condition;
  }

  const [products, totalProducts] = await Promise.all([
    Product.find(filter)
      .populate("category", "name")
      .populate("seller", "fullName avatar")
      .sort(sortBy)
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      currentPage,
      totalPages: Math.ceil(totalProducts / pageLimit),
      totalProducts,
      limit: pageLimit,
    },
  };
};

export const getProductDetails = async ({ productId, collegeId }) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(400, "Invalid product ID.");
  }

  const product = await Product.findOne({
    _id: productId,
    college: collegeId,
    isActive: true,
    quantity: { $gt: 0 },
  })
    .populate("category", "name")
    .populate("seller", "fullName avatar");

  if (!product) {
    throw new ApiError(404, "Product not found.");
  }

  return product;
};


export const addProductImages = async ({
  productId,
  collegeId,
  userId,
  userRole,
  images = [],
}) => {
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, "Invalid product ID.");
  }

  if (!images.length) {
    throw new ApiError(400, "Please select at least one image.");
  }

  const product = await Product.findOne({
    _id: productId,
    college: collegeId,
  });

  if (!product) {
    throw new ApiError(404, "Product not found.");
  }
  
  const isPrivileged = ["OWNER", "ADMIN"].includes(userRole);

  if (!isPrivileged) {
    throw new ApiError(403, "You are not allowed to update this product.");
  }

  const existingImages = product.images || [];

  if (existingImages.length + images.length > 5) {
    throw new ApiError(
      400,
      `You can add only ${5 - existingImages.length} more image(s).`,
    );
  }

  const uploadedImages = [];

  try {
    for (const image of images) {
      const uploadedImage = await uploadToCloudinary(
        image.buffer,
        "campushub/products",
      );

      uploadedImages.push(uploadedImage);
    }

    product.images.push(...uploadedImages);

    await product.save();

    return product;
  } catch (error) {
    await Promise.allSettled(
      uploadedImages.map((image) => deleteFromCloudinary(image.publicId)),
    );

    throw error;
  }
};