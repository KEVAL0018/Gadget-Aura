import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'Mobile Cases',
  'Headphones',
  'Chargers',
  'Laptop Bags',
  'Mics & Webcams',
  'Keyboard & Mouse'
];

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [120, 'Product name cannot exceed 120 characters']
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: PRODUCT_CATEGORIES
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be non-negative']
    },
    originalPrice: {
      type: Number,
      default: null,
      min: [0, 'Original price must be non-negative']
    },
    badge: {
      type: String,
      trim: true,
      default: ''
    },
    image: {
      type: String,
      required: [true, 'Product image path is required'],
      trim: true
    },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 20
    },
    featured: {
      type: Boolean,
      default: false
    },
    specs: {
      type: [String],
      default: []
    }
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', category: 'text' });

export const Product = mongoose.model('Product', productSchema);
