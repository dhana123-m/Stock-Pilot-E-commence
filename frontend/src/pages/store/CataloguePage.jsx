import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import { categoriesApi, productsApi } from "../../api";
import ProductCard from "../../components/ProductCard";

export default function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const category = searchParams.get("category") || "All";
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [stockStatus, setStockStatus] = useState("");

  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchProducts() {
      setLoading(true);
      setError("");
      try {
        const data = await productsApi.list({
          search: search.trim() || undefined,
          category: category !== "All" ? category : undefined,
          sort,
          minPrice: minPrice !== "" ? minPrice : undefined,
          maxPrice: maxPrice !== "" ? maxPrice : undefined,
          stockStatus: stockStatus || undefined,
        });
        if (active) setProducts(data);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    const timer = setTimeout(fetchProducts, 160);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, sort, minPrice, maxPrice, stockStatus]);

  function resetFilters() {
    setSearch("");
    setSort("newest");
    setMinPrice("");
    setMaxPrice("");
    setStockStatus("");
    setSearchParams({});
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h1>Product Catalogue</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            {products.length} {products.length === 1 ? "product" : "products"} matching your criteria
          </p>
        </div>
      </div>

      <div className="card filter-bar">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search products, SKU, description..."
            aria-label="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="input"
          aria-label="Category filter"
          value={category}
          onChange={(e) => {
            if (e.target.value === "All") setSearchParams({});
            else setSearchParams({ category: e.target.value });
          }}
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          className="input"
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Sort: Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name: A to Z</option>
          <option value="rating_desc">Top Rated</option>
        </select>

        <select
          className="input"
          aria-label="Availability filter"
          value={stockStatus}
          onChange={(e) => setStockStatus(e.target.value)}
        >
          <option value="">All Availability</option>
          <option value="in_stock">In Stock Only</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>

        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="number"
            className="input"
            placeholder="Min ₹"
            min="0"
            aria-label="Minimum price"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
          <input
            type="number"
            className="input"
            placeholder="Max ₹"
            min="0"
            aria-label="Maximum price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="card card-pad" style={{ color: "var(--danger)", marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card loading-box">Loading catalogue...</div>
      ) : products.length === 0 ? (
        <div className="card empty-box">
          <SlidersHorizontal size={32} />
          <h3>No matching products</h3>
          <p>Try clearing your search or adjusting price and category filters.</p>
          <button type="button" className="btn btn-secondary" onClick={resetFilters}>
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
