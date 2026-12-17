export type StorageLocation = "fridge" | "freezer" | "pantry";
export type ItemStatus = "in_stock" | "low" | "consumed" | "expired";
export type ItemSource = "receipt" | "barcode" | "photo" | "manual";
export type ReceiptSourceType = "physical_photo" | "online_screenshot" | "online_pdf";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface Profile {
  id: string;
  daily_calories_target: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
  expiring_soon_days: number;
  created_at: string;
  updated_at: string;
}

export interface Receipt {
  id: string;
  user_id: string;
  store_name: string;
  purchased_at: string;
  source_type: ReceiptSourceType;
  storage_path: string | null;
  subtotal: number | null;
  tax: number | null;
  total_amount: number | null;
  currency: string;
  raw_extracted_json: unknown;
  created_at: string;
}

export interface PantryItem {
  id: string;
  user_id: string;
  receipt_id: string | null;
  name: string;
  brand: string | null;
  barcode: string | null;
  category: string;
  location: StorageLocation;
  quantity: number;
  unit: string;
  status: ItemStatus;
  purchase_price: number | null;
  purchased_at: string | null;
  expires_at: string | null;
  image_url: string | null;
  calories_per_serving: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  servings_per_container: number | null;
  serving_size_label: string | null;
  source: ItemSource;
  created_at: string;
  updated_at: string;
}

export interface ItemPriceHistory {
  id: string;
  user_id: string;
  receipt_id: string | null;
  normalized_name: string;
  barcode: string | null;
  store_name: string;
  unit_price: number;
  quantity: number;
  unit: string;
  purchased_at: string;
  created_at: string;
}

export interface MealIngredient {
  name: string;
  amount: string;
  pantry_item_id?: string | null;
  deduct_quantity?: number | null;
}

export interface MealPlan {
  id: string;
  user_id: string;
  plan_date: string;
  meal_type: MealType;
  title: string;
  description: string | null;
  ingredients_json: MealIngredient[];
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_logged: boolean;
  created_at: string;
}
