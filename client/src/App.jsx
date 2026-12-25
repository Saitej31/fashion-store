import Orders from "./Orders.jsx";
import Cart from "./Cart.jsx";
import Login from "./Login.jsx";
import { useEffect, useState } from "react";

async function addToCart(variantId) {
  try {
    const res = await fetch((import.meta.env.VITE_API_URL || "http://localhost:5000") + "/api/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + localStorage.getItem("token"),
      },
      body: JSON.stringify({ variantId }),
    });
    const data = await res.json();
    alert(res.ok ? "Added to cart. Quantity: " + data.quantity : data.error);
  } catch {
    alert("Cannot reach the server");
  }
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch((import.meta.env.VITE_API_URL || "http://localhost:5000") + "/api/products")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setProducts)
      .catch(() => setError("Could not load products. Is the server running?"));
  }, []);

  return (
    <main>
      <h1>Fashion Store</h1>
      <Login />
      <Cart />
      <Orders />
      {error && <p>{error}</p>}
      {products.map((p) => (
        <div key={p.id}>
          <h2>{p.name}</h2>
          <p>{p.description}</p>
          <p>{"\u20B9"}{p.price / 100}</p>
          <p>Add to cart: {p.variants.map((v) => (
            <button key={v.id} disabled={v.stock === 0} onClick={() => addToCart(v.id)}>{v.size}</button>
          ))}</p>
        </div>
      ))}
    </main>
  );
}





