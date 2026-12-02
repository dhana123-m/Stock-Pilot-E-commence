import { initialProducts } from "./data/products";

export const initialState = { products: initialProducts, cart: {} };

export function reducer(state, action) {
  const { products, cart } = state;
  switch (action.type) {
    case "ADD":
      return { ...state, cart: { ...cart, [action.id]: 1 } };

    case "INC": {
      const p = products.find((x) => x.id === action.id);
      const n = cart[action.id] || 0;
      return n < p.stock ? { ...state, cart: { ...cart, [action.id]: n + 1 } } : state;
    }

    case "DEC": {
      const next = { ...cart };
      const n = (cart[action.id] || 0) - 1;
      if (n <= 0) delete next[action.id];
      else next[action.id] = n;
      return { ...state, cart: next };
    }

    case "REMOVE": {
      const next = { ...cart };
      delete next[action.id];
      return { ...state, cart: next };
    }

    case "CHECKOUT":
      return {
        products: products.map((p) => ({ ...p, stock: p.stock - (cart[p.id] || 0) })),
        cart: {},
      };

    case "ADD_PRODUCT":
      return { ...state, products: [action.product, ...products] };

    default:
      return state;
  }
}
