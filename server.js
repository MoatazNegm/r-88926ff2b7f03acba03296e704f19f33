// Extract of server.js. Change only the lines between the region markers; the rest is a stand-in.
// In the real file: import { recordRevMiddleware, staleRefusal } from './shared/orderRev.js';

//==== region r01-save-head ====
const updateInCollection = (col) => (req, res) => {
    let poDroppedS = 0, lineCntS = 0; const rcvOutS = []; // Round 1326 (TKT001X (3)): parts whose client-sent PO number / PO group was not stored
    const db = getDb(req);
    if (col === 'inventory') { const iw = inventoryWriteRefusal(req, db); if (iw) return res.status(403).json(iw); } // TKT002X
    if (!db[col]) db[col] = [];
    let index = db[col].findIndex(it => it.id === req.params.id);
    // recordRev says which copy the caller edited: taken out of the body here (never merged), compared before the merge.
    let sentRev; if (col === 'orders') { sentRev = req.body?.recordRev; delete req.body?.recordRev; }
//==== end r01-save-head ====
    // (stand-in for the rest of the save)
    if (index === -1) return res.status(404).json({ error: "Item not found" });
    if (col === 'orders') { const st = staleRefusal(db[col][index], sentRev); if (st) return res.status(409).json(st); }
    return res.json({ reached: true, body: req.body });
};

//==== region r02-line-add-head ====
app.post('/api/v1/orders/:id/items', (req, res) => {
    const db = getDb(req);
    const user = req.headers['x-user'] || 'System';
    const order = (db.orders || []).find(o => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });
    // v1.0001337 round 2 (validator 1337 V10, lock): add-line obeys the order lock of the order save (an Order Management / Sales-only
    // caller may not add a line to an order past Technical Review: same 403 and text, before any data refusal); other roles unchanged.
    { const lw = ORDER_LINE_WRITE_DENIED(req, db); if (lw) return res.status(403).json({ error: lw }); } // TKT003X: line routes take the order-line role gate
    { const lk = ORDER_EDIT_LOCKED_REASON(req, order); if (lk) return res.status(403).json({ error: lk }); }
    { const st = staleRefusal(order, req.body?.recordRev); if (st) return res.status(409).json(st); delete req.body?.recordRev; } // never stored on a line

    { const rootN = closedRootOfCallOff(order, db.orders || []); if (rootN) return res.status(400).json({ error: `Refused: order ${order.internalOrderNumber} is a call-off of the closed blanket contract ${rootN.internalOrderNumber}; the closed settlement is final - no line can be added.` }); }
//==== end r02-line-add-head ====
    return res.json({ reached: true, body: req.body }); // (stand-in for the rest of the route)
});

//==== region r03-line-change-head ====
app.put('/api/v1/orders/:id/items/:itemId', (req, res) => {
    const db = getDb(req);
    const user = req.headers['x-user'] || 'System';
    const order = (db.orders || []).find(o => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });
    // v1.0001338 (TKT004X, permissions): the line edit obeys the order lock of the order save and add-line (an Order Management /
    // Sales-only caller may not change a line of an order past Technical Review: same 403 and text, before any data refusal); before,
    // sales1 changed a line of an IN_PRODUCT_HUB order (200). Other roles and the editable statuses are unchanged.
    { const lw = ORDER_LINE_WRITE_DENIED(req, db); if (lw) return res.status(403).json({ error: lw }); } // TKT003X: line routes take the order-line role gate
    { const lk = ORDER_EDIT_LOCKED_REASON(req, order); if (lk) return res.status(403).json({ error: lk }); }
    { const st = staleRefusal(order, req.body?.recordRev); if (st) return res.status(409).json(st); delete req.body?.recordRev; } // never stored on a line

    order.items = order.items || [];
    const itemIdx = order.items.findIndex(it => it.id === req.params.itemId);
    if (itemIdx === -1) return res.status(404).json({ error: "Order item not found" });

    // R34 round 11 (validator 10, defect 3): the lines of a call-off of a closed blanket contract are final on every path.
    { const rootP = closedRootOfCallOff(order, db.orders || []); if (rootP) return res.status(400).json({ error: `Refused: order ${order.internalOrderNumber} is a call-off of the closed blanket contract ${rootP.internalOrderNumber}; the closed settlement is final - no line can be changed.` }); }
//==== end r03-line-change-head ====
    return res.json({ reached: true, body: req.body }); // (stand-in for the rest of the route)
});
