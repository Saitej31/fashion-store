import { useState } from "react";

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  async function loadOrders() {
    setError("");
    setOrders(null);
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || "http://localhost:5000") + "/api/orders", {
        headers: { Authorization: "Bearer " + localStorage.getItem("token") },
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      setOrders(data);
    } catch {
      setError("Cannot reach the server");
    }
  }

  return (
    <div>
      <button onClick={loadOrders}>My orders</button>
      {error && <p>{error}</p>}
      {orders && orders.length === 0 && <p>No orders yet</p>}
      {orders && orders.map((o) => (
        <div key={o.id}>
          <p><strong>Order #{o.id}</strong> - {o.status} - {"\u20B9"}{o.total / 100}</p>
          {o.items.map((i) => (
            <p key={i.id}>{i.variant.product.name} ({i.variant.size}) x {i.quantity}</p>
          ))}
        </div>
      ))}
    </div>
  );
}

