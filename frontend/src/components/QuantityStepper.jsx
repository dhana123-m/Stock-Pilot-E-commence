export function QuantityStepper({ product, qty, dispatch }) {
  return (
    <div className="qty">
      <button aria-label={`Decrease quantity of ${product.name}`} onClick={() => dispatch({ type: "DEC", id: product.id })}>
        −
      </button>
      <output>{qty}</output>
      <button
        aria-label={`Increase quantity of ${product.name}`}
        disabled={qty >= product.stock}
        onClick={() => dispatch({ type: "INC", id: product.id })}
      >
        +
      </button>
    </div>
  );
}

// Shows "Add to cart" first, then the − qty + stepper once the item is in the cart
export function CartAction({ product, qty, dispatch }) {
  if (product.stock === 0) return <button className="primary-button" disabled>Out of stock</button>;
  if (!qty)
    return (
      <button className="primary-button" onClick={() => dispatch({ type: "ADD", id: product.id })}>
        Add to cart
      </button>
    );
  return <QuantityStepper product={product} qty={qty} dispatch={dispatch} />;
}
