"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { ProductType } from "@digital-product/shared";
import { trackEvent } from "./pixel";

export interface CartItem {
  productId: string;
  title: string;
  titleBn?: string;
  slug: string;
  price: number;
  discountPrice?: number | null;
  productType: ProductType;
  thumbnailUrl: string;
}

interface CartContextValue {
  items: CartItem[];
  removedCount: number;
  addItem: (item: CartItem) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  revalidate: () => Promise<void>;
  subtotal: number;
}

const CART_STORAGE_KEY = "dg_bd_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [removedCount, setRemovedCount] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // Ignore malformed storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addItem = useCallback((item: CartItem) => {
    setItems((prev) => {
      if (prev.some((p) => p.productId === item.productId)) return prev;
      return [...prev, item];
    });
    const effective =
      item.discountPrice != null && item.discountPrice < item.price
        ? item.discountPrice
        : item.price;
    void trackEvent({
      eventName: "AddToCart",
      productId: item.productId,
      value: effective,
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((p) => p.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const revalidate = useCallback(async () => {
    if (items.length === 0) return;
    try {
      const res = await fetch("/api/v1/cart/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: items.map((i) => i.productId) }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: { items: CartItem[]; removedIds: string[] };
      };
      if (json.success && json.data) {
        setItems(json.data.items);
        setRemovedCount(json.data.removedIds.length);
      }
    } catch {
      // Keep cached items if offline
    }
  }, [items]);

  const subtotal = items.reduce((acc, item) => {
    const eff =
      item.discountPrice != null && item.discountPrice < item.price
        ? item.discountPrice
        : item.price;
    return acc + eff;
  }, 0);

  return (
    <CartContext.Provider
      value={{ items, removedCount, addItem, removeItem, clearCart, revalidate, subtotal }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
