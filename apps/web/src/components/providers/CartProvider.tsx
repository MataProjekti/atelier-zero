'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartAddInput } from '@atelier-zero/shared-validation';
import type { CartDto } from '@atelier-zero/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

interface AddOptions {
  configToken?: string | null;
  openDrawer?: boolean;
  silent?: boolean;
}

interface CartContextValue {
  cart: CartDto | null;
  loading: boolean;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  refresh: () => Promise<void>;
  addItem: (input: CartAddInput, options?: AddOptions) => Promise<CartDto | null>;
  updateItem: (itemId: string, quantity: number) => Promise<CartDto | null>;
  removeItem: (itemId: string) => Promise<CartDto | null>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [isOpen, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await api<CartDto>('/cart');
      setCart(next);
    } catch {
      // The storefront still renders when the API is offline.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  const addItem = useCallback(
    async (input: CartAddInput, options: AddOptions = {}): Promise<CartDto | null> => {
      try {
        const next = await api<CartDto>('/cart/items', {
          method: 'POST',
          body: input,
          headers: options.configToken ? { 'x-config-token': options.configToken } : undefined,
        });
        setCart(next);
        if (options.openDrawer !== false) setOpen(true);
        if (!options.silent) notify('Added to your selection.', 'success');
        return next;
      } catch (error) {
        notify(errorMessage(error), 'error');
        return null;
      }
    },
    [notify],
  );

  const updateItem = useCallback(
    async (itemId: string, quantity: number): Promise<CartDto | null> => {
      try {
        const next = await api<CartDto>(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } });
        setCart(next);
        return next;
      } catch (error) {
        notify(errorMessage(error), 'error');
        return null;
      }
    },
    [notify],
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<CartDto | null> => {
      try {
        const next = await api<CartDto>(`/cart/items/${itemId}`, { method: 'DELETE' });
        setCart(next);
        return next;
      } catch (error) {
        notify(errorMessage(error), 'error');
        return null;
      }
    },
    [notify],
  );

  const clearCart = useCallback(async () => {
    try {
      const next = await api<CartDto>('/cart', { method: 'DELETE' });
      setCart(next);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }, [notify]);

  const value = useMemo(
    () => ({ cart, loading, isOpen, setOpen, refresh, addItem, updateItem, removeItem, clearCart }),
    [cart, loading, isOpen, refresh, addItem, updateItem, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
