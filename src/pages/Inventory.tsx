
import { useEffect, useState } from "react";
import { Plus, Search, Package, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { storage } from "../services/storage";
import type { InventoryItem } from "../types/domain";

function Inventory() {
  const { user } = useAuth();
  const canManageStock =
    user?.role === "Admin" || user?.role === "Collection Centre";
  const [items, setItems] = useState<InventoryItem[]>(() => storage.getInventory());
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    storage.saveInventory(items);
  }, [items]);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Blanket");
  const [quantity, setQuantity] = useState("");
  const [centre, setCentre] = useState("");
  const [condition, setCondition] = useState("Good");

  const total = items.reduce((sum, item) => sum + item.quantity, 0);

  const filteredItems = items.filter((item) =>
    `${item.name} ${item.centre} ${item.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function addItem() {
    if (!name.trim() || !quantity || !centre.trim() || Number(quantity) <= 0) {
      alert("Please enter valid details for every field.");
      return;
    }

    const newItem: InventoryItem = {
      id: Date.now(),
      name,
      category,
      quantity: Number(quantity),
      centre,
      condition,
    };

    setItems((current) => [...current, newItem]);
    setName("");
    setQuantity("");
    setCentre("");
    setCategory("Blanket");
    setCondition("Good");
    setShowForm(false);
  }

  function deleteItem(id: number) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  return (
    <div>
      <div className="inventory-header">
        <div>
          <span className="breadcrumb">Pages / Inventory</span>
          <h1>Inventory Management</h1>
          <p>Manage and monitor donated resources across collection centres.</p>
        </div>
        {canManageStock && (
          <button className="add-button" onClick={() => setShowForm(!showForm)}>
            <Plus size={17} /> Add donation
          </button>
        )}
      </div>

      <div className="inventory-summary">
        <div className="stat-card">
          <div className="stat-top"><span>Total items</span><Package /></div>
          <h2>{total.toLocaleString("en-IN")}</h2>
          <small>Items currently recorded</small>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Inventory categories</span><Package /></div>
          <h2>{new Set(items.map((item) => item.category)).size}</h2>
          <small>Different item types</small>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Low stock records</span><Package /></div>
          <h2>{items.filter((item) => item.quantity < 20).length}</h2>
          <small>Below 20 items</small>
        </div>
      </div>

      {showForm && (
        <div className="panel donation-form">
          <h3>Add new donation</h3>
          <p>Enter the details of the newly received items.</p>

          <div className="form-grid">
            <label>
              Item name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Woollen blankets" />
            </label>

            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>Blanket</option>
                <option>Jacket</option>
              </select>
            </label>

            <label>
              Quantity
              <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Enter quantity" />
            </label>

            <label>
              Collection centre
              <input value={centre} onChange={(e) => setCentre(e.target.value)} placeholder="e.g. Coimbatore Central" />
            </label>

            <label>
              Condition
              <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                <option>Excellent</option>
                <option>Good</option>
                <option>Needs checking</option>
              </select>
            </label>
          </div>

          <div className="form-actions">
            <button className="cancel-button" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="add-button" onClick={addItem}>Save donation</button>
          </div>
        </div>
      )}

      <div className="panel inventory-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>Available inventory</h3>
            <p>All recorded donations</p>
          </div>
          <div className="inventory-search">
            <Search size={17} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search inventory..." />
          </div>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>ITEM NAME</th>
                <th>CATEGORY</th>
                <th>STOCK (AVAIL / RES)</th>
                <th>COLLECTION CENTRE</th>
                <th>CONDITION</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.category}</td>
                  <td>
                    <strong>{Math.max(0, item.quantity - (item.reservedQty ?? 0))}</strong>
                    <span className="text-[11px] text-[#7c8c83]">
                      {" "}/ {item.reservedQty ?? 0} res ({item.quantity} total)
                    </span>
                  </td>
                  <td>{item.centre}</td>
                  <td>{item.condition}</td>
                  <td>
                    <span className={item.quantity < 20 ? "stock-low" : "stock-good"}>
                      {item.quantity < 20 ? "Low stock" : "Available"}
                    </span>
                  </td>
                  <td>
                    {canManageStock ? (
                      <button className="delete-button" onClick={() => deleteItem(item.id)} title="Delete item">
                        <Trash2 size={16} />
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#9ba8a0]">View only</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredItems.length === 0 && (
                <tr><td colSpan={7}>No matching inventory records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Inventory;
