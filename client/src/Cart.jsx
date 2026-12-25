import { useState } from "react";

export default function Cart() {
  const [cart, setCart] = useState(null);
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState(null);

  async function payNow() {
    try {
      await api("/orders/" + orderId + "/demo-pay", { method: "POST" });
      setMessage("Order #" + orderId + " is PAID (demo payment)");
      setOrderId(null);
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function api(path, options = {}) {
    const res = await fetch((import.meta.env.VITE_API_URL || "http://localhost:5000") + "/api" + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + localStorage.getItem("token"),
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }

  async function loadCart() {
    setMessage("");
    setCart(null);
    try {
      setCart(await api("/cart"));
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function placeOrder(e) {
    e.preventDefault();
    try {
      const order = await api("/orders", { method: "POST", body: JSON.stringify({ address }) });
      setCart(null);
      setOrderId(order.id);
      setMessage("Order #" + order.id + " placed (payment pending)");
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <div>
      <button onClick={loadCart}>View cart</button>
      {message && <p>{message}</p>}
      {orderId && <button onClick={payNow}>Pay now (demo)</button>}
      {cart && (
        <>
          {cart.items.map((i) => (
            <p key={i.id}>
              {i.variant.product.name} ({i.variant.size}) x {i.quantity}
            </p>
          ))}
          <strong>Total: {"\u20B9"}{cart.total / 100}</strong>
          {cart.items.length > 0 && (
            <form onSubmit={placeOrder}>
              <p><input placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} required /></p>
              <button>Place order</button>
            </form>
          )}
        </>
      )}
    </div>
  );
}


