import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cartApi, settingsApi, wishlistApi } from "../api";
import { useAuth } from "./AuthContext";

const StoreContext = createContext(null);

const GUEST_CART_KEY = "stockpilot_guest_cart";

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }) {
  const { isAuthenticated, loading: authLoading } = useAuth();

  const [settings, setSettings] = useState({
    store_name: "StockPilot",
    store_tagline: "Smart Commerce & Fulfillment Platform",
    gst_rate: 0.18,
    shipping_fee: 99,
    free_shipping_threshold: 999,
    default_low_stock_threshold: 10,
  });

  const [cart, setCart] = useState({
    items: [],
    item_count: 0,
    subtotal: 0,
    gst_rate: 0.18,
    gst_amount: 0,
    shipping_charge: 0,
    free_shipping_threshold: 999,
    total_amount: 0,
  });

  const [wishlistIds, setWishlistIds] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const notify = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setConfirmState({
        title: options.title || "Confirm action",
        message: options.message || "Are you sure you want to continue?",
        confirmText: options.confirmText || "Confirm",
        cancelText: options.cancelText || "Cancel",
        danger: Boolean(options.danger),
        resolve,
      });
    });
  }, []);

  function handleConfirmResponse(accepted) {
    if (confirmState?.resolve) {
      confirmState.resolve(accepted);
    }
    setConfirmState(null);
  }

  const refreshSettings = useCallback(async () => {
    try {
      const data = await settingsApi.get();
      setSettings(data);
    } catch {
      // Keep fallback settings
    }
  }, []);

  const computeGuestCart = useCallback(
    (guestItems) => {
      const subtotal = guestItems.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);
      const gstRate = Number(settings.gst_rate ?? 0.18);
      const gstAmount = Math.round(subtotal * gstRate);
      const freeThreshold = Number(settings.free_shipping_threshold ?? 999);
      const shippingCharge =
        subtotal === 0 || subtotal >= freeThreshold ? 0 : Number(settings.shipping_fee ?? 99);
      return {
        items: guestItems,
        item_count: guestItems.reduce((sum, i) => sum + Number(i.quantity), 0),
        subtotal,
        gst_rate: gstRate,
        gst_amount: gstAmount,
        shipping_charge: shippingCharge,
        free_shipping_threshold: freeThreshold,
        total_amount: subtotal + gstAmount + shippingCharge,
      };
    },
    [settings]
  );

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      const guestItems = readGuestCart();
      setCart(computeGuestCart(guestItems));
      return;
    }

    const guestItems = readGuestCart();
    if (guestItems.length > 0) {
      for (const item of guestItems) {
        try {
          await cartApi.add(item.product_id, item.quantity);
        } catch {
          // Ignore individual stock limits during merge
        }
      }
      localStorage.removeItem(GUEST_CART_KEY);
    }

    try {
      const data = await cartApi.get();
      setCart(data);
    } catch {
      // ignore
    }
  }, [isAuthenticated, computeGuestCart]);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setWishlistIds([]);
      return;
    }
    try {
      const items = await wishlistApi.list();
      setWishlistIds(items.map((i) => i.id));
    } catch {
      setWishlistIds([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    settingsApi
      .get()
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      await refreshCart();
      if (!active) return;
      await refreshWishlist();
    })();
    return () => {
      active = false;
    };
  }, [authLoading, refreshCart, refreshWishlist]);

  async function addToCart(product, quantity = 1) {
    if (product.stock <= 0) {
      notify("This product is out of stock", "error");
      return;
    }
    if (!isAuthenticated) {
      const current = readGuestCart();
      const idx = current.findIndex((i) => i.product_id === product.id);
      const nextQty = (idx >= 0 ? current[idx].quantity : 0) + quantity;
      if (nextQty > product.stock) {
        notify(`Only ${product.stock} unit(s) available`, "error");
        return;
      }
      if (idx >= 0) {
        current[idx].quantity = nextQty;
      } else {
        current.unshift({
          id: product.id,
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          category: product.category,
          price: product.price,
          stock: product.stock,
          image_url: product.image_url,
          icon: product.icon,
          quantity: nextQty,
        });
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(current));
      setCart(computeGuestCart(current));
      notify(`${product.name} added to cart`);
      return;
    }

    try {
      const updated = await cartApi.add(product.id, quantity);
      setCart(updated);
      notify(`${product.name} added to cart`);
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function updateCartQuantity(productId, quantity) {
    if (!isAuthenticated) {
      let current = readGuestCart();
      if (quantity <= 0) {
        current = current.filter((i) => i.product_id !== productId);
      } else {
        current = current.map((i) =>
          i.product_id === productId ? { ...i, quantity: Math.min(quantity, i.stock) } : i
        );
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(current));
      setCart(computeGuestCart(current));
      return;
    }
    try {
      const updated = await cartApi.update(productId, quantity);
      setCart(updated);
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function removeFromCart(productId) {
    if (!isAuthenticated) {
      const next = readGuestCart().filter((i) => i.product_id !== productId);
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
      setCart(computeGuestCart(next));
      return;
    }
    try {
      const updated = await cartApi.remove(productId);
      setCart(updated);
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function toggleWishlist(productId) {
    if (!isAuthenticated) {
      notify("Please sign in to save items to your wishlist", "warning");
      return false;
    }
    try {
      const res = await wishlistApi.toggle(productId);
      setWishlistIds((prev) =>
        res.wished ? [...new Set([...prev, productId])] : prev.filter((id) => id !== productId)
      );
      notify(res.wished ? "Saved to wishlist" : "Removed from wishlist");
      return res.wished;
    } catch (err) {
      notify(err.message, "error");
      return false;
    }
  }

  return (
    <StoreContext.Provider
      value={{
        settings,
        refreshSettings,
        cart,
        refreshCart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        cartOpen,
        setCartOpen,
        wishlistIds,
        refreshWishlist,
        toggleWishlist,
        notify,
        confirm,
      }}
    >
      {children}

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item ${t.type}`}>
            <span>{t.message}</span>
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {confirmState && (
        <div className="modal-backdrop" onClick={() => handleConfirmResponse(false)}>
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title">{confirmState.title}</h3>
            <p>{confirmState.message}</p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleConfirmResponse(false)}
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                className={`btn ${confirmState.danger ? "btn-danger" : "btn-primary"}`}
                onClick={() => handleConfirmResponse(true)}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </StoreContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
