"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Package,
  Trash2,
  Edit,
  ImageIcon,
  MapPin,
  Store,
  LogOut,
  MessageSquare,
  Tag,
} from "lucide-react";
import type { Product } from "@/types";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/client";
import { useRouter } from "next/navigation";

export default function SellerDashboard() {
  const { profile } = useAuth();
  const router = useRouter();
  const supabase = createClient();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [badge, setBadge] = useState("In Stock");
  const [category, setCategory] = useState("clothing");
  const [locationName, setLocationName] = useState("");
  const [locationUrl, setLocationUrl] = useState("");
  const [shopUrl, setShopUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    fetchProducts();
  }, [profile?.id]);

  async function fetchProducts() {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("seller_id", profile!.id)
      .order("created_at", { ascending: false });
    setProducts(data ?? []);
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile?.id) return;

    const productData = {
      seller_id: profile.id,
      title,
      price: parseFloat(price),
      description: description || null,
      badge,
      badge_color: "emerald",
      category,
      location_name: locationName || null,
      location_url: locationUrl || null,
      shop_url: shopUrl || null,
      image_url: imageUrl || "/images/placeholder.jpg",
    };

    if (editId) {
      await supabase.from("products").update(productData).eq("id", editId);
    } else {
      await supabase.from("products").insert(productData);
    }

    resetForm();
    fetchProducts();
  }

  function resetForm() {
    setTitle("");
    setPrice("");
    setDescription("");
    setBadge("In Stock");
    setCategory("clothing");
    setLocationName("");
    setLocationUrl("");
    setShopUrl("");
    setImageUrl("");
    setEditId(null);
    setShowForm(false);
  }

  function editProduct(product: Product) {
    setTitle(product.title);
    setPrice(product.price.toString());
    setDescription(product.description ?? "");
    setBadge(product.badge);
    setCategory(product.category);
    setLocationName(product.location_name ?? "");
    setLocationUrl(product.location_url ?? "");
    setShopUrl(product.shop_url ?? "");
    setImageUrl(product.image_url);
    setEditId(product.id);
    setShowForm(true);
  }

  async function deleteProduct(id: string) {
    await supabase.from("products").delete().eq("id", id);
    fetchProducts();
  }

  async function toggleAvailability(id: string, current: boolean) {
    await supabase
      .from("products")
      .update({ is_available: !current })
      .eq("id", id);
    fetchProducts();
  }

  async function handleSignOut() {
    await signOut(auth);
    router.push("/login");
  }

  if (!profile) return null;

  return (
    <main className="min-h-screen bg-[#0c0c12] text-white">
      {/* Header */}
      <header className="sticky top-0 bg-[#0c0c12]/95 backdrop-blur-sm border-b border-zinc-800 z-30">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center font-bold text-sm">
              W
            </div>
            <div>
              <h1 className="font-bold text-lg">Seller Dashboard</h1>
              <p className="text-xs text-zinc-500">
                {profile.display_name ?? profile.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/seller-inbox")}
              className="p-2.5 bg-zinc-900 hover:bg-zinc-800 rounded-xl transition"
              title="Buyer Messages"
            >
              <MessageSquare size={18} className="text-zinc-400" />
            </button>
            <button
              onClick={handleSignOut}
              className="p-2.5 bg-zinc-900 hover:bg-zinc-800 rounded-xl transition"
              title="Sign Out"
            >
              <LogOut size={18} className="text-zinc-400" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-zinc-900 rounded-2xl p-4 border border-zinc-800">
            <Package size={20} className="text-rose-500 mb-2" />
            <p className="text-2xl font-bold">{products.length}</p>
            <p className="text-xs text-zinc-500">Products</p>
          </div>
          <div className="bg-zinc-900 rounded-2xl p-4 border border-zinc-800">
            <Tag size={20} className="text-emerald-500 mb-2" />
            <p className="text-2xl font-bold">
              {products.filter((p) => p.is_available).length}
            </p>
            <p className="text-xs text-zinc-500">Available</p>
          </div>
          <div className="bg-zinc-900 rounded-2xl p-4 border border-zinc-800">
            <Store size={20} className="text-amber-500 mb-2" />
            <p className="text-2xl font-bold">
              {products.filter((p) => !p.is_available).length}
            </p>
            <p className="text-xs text-zinc-500">Sold Out</p>
          </div>
        </div>

        {/* Add Product Button */}
        <button
          onClick={() => setShowForm(!showForm)}
          className="w-full mb-6 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 py-3.5 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2"
        >
          <Plus size={18} />
          {showForm ? "Cancel" : "Add New Product"}
        </button>

        {/* Product Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6 mb-8 space-y-4"
          >
            <h2 className="font-bold text-lg mb-2">
              {editId ? "Edit Product" : "New Product"}
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                  placeholder="Product name"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  step="0.01"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                  placeholder="1999.00"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 mb-1 block">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition resize-none"
                placeholder="Product description..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Image URL
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Badge
                </label>
                <select
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                >
                  <option>In Stock</option>
                  <option>Rare Find</option>
                  <option>Trending</option>
                  <option>Limited Edition</option>
                  <option>New Arrival</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Location Name
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                  placeholder="Mumbai, India"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 mb-1 block">
                  Shop URL
                </label>
                <input
                  type="text"
                  value={shopUrl}
                  onChange={(e) => setShopUrl(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm focus:border-rose-500 focus:outline-none transition"
                  placeholder="https://myshop.com"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-500 py-3 rounded-xl font-bold text-sm transition"
            >
              {editId ? "Save Changes" : "Add Product"}
            </button>
          </form>
        )}

        {/* Product List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <Package size={48} className="text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500 text-sm">
              No products yet. Add your first product above.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((product) => (
              <div
                key={product.id}
                className="bg-zinc-900 rounded-2xl border border-zinc-800 p-4 flex items-center gap-4"
              >
                <div className="w-16 h-16 rounded-xl bg-zinc-800 flex-shrink-0 overflow-hidden">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon size={20} className="text-zinc-600" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm truncate">
                    {product.title}
                  </h3>
                  <p className="text-emerald-400 text-xs font-bold">
                    ₹{product.price.toLocaleString("en-IN")}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        product.is_available
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {product.is_available ? "Available" : "Sold Out"}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                      {product.badge}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleAvailability(product.id, product.is_available)}
                    className={`p-2 rounded-lg transition text-xs font-bold ${
                      product.is_available
                        ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
                        : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                    }`}
                    title={product.is_available ? "Mark Sold Out" : "Mark Available"}
                  >
                    {product.is_available ? "Sold" : "Avail"}
                  </button>
                  <button
                    onClick={() => editProduct(product)}
                    className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition"
                    title="Edit"
                  >
                    <Edit size={14} className="text-zinc-400" />
                  </button>
                  <button
                    onClick={() => deleteProduct(product.id)}
                    className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition"
                    title="Delete"
                  >
                    <Trash2 size={14} className="text-red-400" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
