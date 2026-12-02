export type UserRole = 'buyer' | 'seller';

export interface User {
  id: string;
  firebase_uid: string;
  email: string;
  display_name: string | null;
  name?: string | null;
  role: UserRole;
  avatar_url: string | null;
  avatar?: string;
  created_at: string;
}

export type Seller = User;

export interface Product {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  price: number;
  priceFormatted?: string;
  image_url: string;
  image?: string;
  images?: string[];
  badge: string;
  badge_color: string;
  badgeColor?: string;
  category: string;
  location_name: string | null;
  locationName?: string;
  location_url: string | null;
  locationUrl?: string;
  shop_url: string | null;
  shopUrl?: string;
  is_available: boolean;
  created_at: string;
  // Joined data
  seller?: User | string;
}

export type SwipeDirection = 'left' | 'right' | 'super';

export interface Swipe {
  id: string;
  buyer_id: string;
  product_id: string;
  direction: SwipeDirection;
  created_at: string;
}

export interface Conversation {
  id: string;
  buyer_id: string;
  seller_id: string;
  product_id: string;
  created_at: string;
  updated_at?: string;
  // Joined data
  product?: Product;
  seller?: User;
  buyer?: User;
  last_message?: Message;
  lastMessage?: Message;
  unread_count?: number;
  unreadCount?: number;
  lastMessageAt?: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export type OrderStatus = 'created' | 'paid' | 'escrow' | 'released' | 'refunded';

export interface Order {
  id: string;
  buyer_id: string;
  product_id: string;
  conversation_id: string | null;
  amount: number;
  currency: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  status: OrderStatus;
  created_at: string;
  // Joined data
  product?: Product;
}
