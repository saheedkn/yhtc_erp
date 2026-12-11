(() => {
    const PARTY_DOCTYPES = ["Customer", "Supplier", "Employee", "Shareholder"];

    const esc = value => frappe.utils.escape_html(String(value ?? ""));
    const money = value => frappe.format(value || 0, { fieldtype: "Currency" });

    PARTY_DOCTYPES.forEach(doctype => {
        frappe.ui.form.on(doctype, {
            refresh(frm) {
                if (frm.is_new() || !frm.get_field("custom_party_ledger_html")) return;
                load_ledger(frm);
            }
        });
    });

    function load_ledger(frm) {
        const wrapper = frm.get_field("custom_party_ledger_html").$wrapper;

        wrapper.html('<div style="padding:25px;text-align:center">Loading Party Ledger...</div>');

        frappe.call({
            method: "yhtc_erp.api.party_ledger.get_party_ledger",
            args: { doctype: frm.doctype, party: frm.doc.name },
            callback(r) {
                if (r.message) render_ledger(frm, r.message);
            },
            error() {
                wrapper.html('<div style="padding:20px;color:#b42318">Unable to load Party Ledger.</div>');
            }
        });
    }

    function render_ledger(frm, data) {
        const wrapper = frm.get_field("custom_party_ledger_html").$wrapper;
        const transactions = data.transactions || [];
        const voucherTypes = [...new Set(transactions.map(r => r.voucher_type))].sort();

        wrapper.html(`
            <style>
                .party-ledger { padding:12px 5px; color:var(--text-color); }
                .party-ledger-cards {
                    display:grid; grid-template-columns:repeat(4,minmax(0,1fr));
                    gap:12px; margin-bottom:20px;
                }
                .party-ledger-card {
                    padding:15px; border:1px solid var(--border-color);
                    border-radius:8px; background:var(--card-bg); min-width:0;
                }
                .party-ledger-card-label { font-size:12px; color:var(--text-muted); margin-bottom:8px; }
                .party-ledger-card-value { font-size:18px; font-weight:700; overflow-wrap:anywhere; }
                .party-ledger-actions {
                    display:flex; gap:12px; align-items:end; flex-wrap:wrap; margin-bottom:15px;
                }
                .party-ledger-filter { min-width:140px; flex:1; }
                .party-ledger-date-filter {
                    flex: 0 0 125px;
                    min-width: 125px;
                    max-width: 125px;
                }
                .party-ledger-filter label {
                    display:block; font-size:12px; margin-bottom:5px; color:var(--text-muted);
                }
                .party-ledger-filter input, .party-ledger-filter select {
                    width:100%; height:36px; border:1px solid var(--border-color);
                    border-radius:6px; padding:5px 9px; background:var(--control-bg);
                    color:var(--text-color);
                }
                .party-ledger-check {
                    display:flex; align-items:center; gap:7px; min-height:36px;
                    white-space:nowrap; font-size:12px;
                }
                .party-ledger-table-wrap {
                    max-height:540px; overflow:auto; border:1px solid var(--border-color);
                    border-radius:8px;
                }
                .party-ledger-table {
                    width:100%; min-width:850px; table-layout:auto;
                    border-collapse:collapse; font-size:12px;
                }
                .party-ledger-table th {
                    position:sticky; top:0; z-index:2; background:var(--subtle-fg);
                    padding:11px 9px; text-align:left; white-space:nowrap;
                    border-bottom:1px solid var(--border-color);
                }
                .party-ledger-table td {
                    padding:9px; border-bottom:1px solid var(--border-color); vertical-align:top;
                }
                .party-ledger-table th:nth-child(4),
                .party-ledger-table td:nth-child(4),
                .party-ledger-table th:nth-child(5),
                .party-ledger-table td:nth-child(5) {
                    min-width:150px; white-space:normal; overflow-wrap:anywhere;
                }
                .party-ledger-table tr:hover td { background:var(--highlight-color); }
                .party-ledger-number {
                    text-align:right !important; white-space:nowrap;
                    font-variant-numeric:tabular-nums;
                }
                .party-ledger-voucher { color:var(--link-color); font-weight:600; cursor:pointer; }
                .party-ledger-voucher:hover { text-decoration:underline; }
                .party-ledger-empty { padding:30px !important; text-align:center; color:var(--text-muted); }
                @media(max-width:850px) {
                    .party-ledger-cards { grid-template-columns:repeat(2,minmax(0,1fr)); }
                }
            
                /* Consistent summary card alignment */
                .party-ledger-card {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    min-height: 72px;
                }

                .party-ledger-card-label,
                .party-ledger-card-value {
                    font-size: 14px !important;
                    margin: 0 !important;
                    line-height: 1.3;
                }

                .party-ledger-card-label {
                    font-weight: 500;
                }

                .party-ledger-card-value {
                    font-weight: 600;
                    text-align: right;
                }

                /* Balance column slightly larger */
                .party-ledger-table th:nth-child(8),
                .party-ledger-table td:nth-child(8) {
                    font-size: 14px;
                    font-weight: 600;
                }

                /* Equal filter widths */
                .party-ledger-actions {
                    display: flex;
                    flex-wrap: nowrap;
                    align-items: center;
                    gap: 10px;
                    white-space: nowrap;
                }

                .party-ledger-filter {
                    flex: 1 1 0;
                    min-width: 0;
                }

                .party-ledger-filter input,
                .party-ledger-filter select {
                    width: 100%;
                }

                /* Checkbox vertical alignment */
                .party-ledger-check {
                    display: flex;
                    align-items: center;
                    justify-content: flex-start;
                    flex: 0 0 auto;
                    margin: 0;
                    min-height: 36px;
                    white-space: nowrap;
                }

                /* Equal button dimensions */
                .party-ledger-actions #pl-reset,
                .party-ledger-actions #pl-print {
                    flex: 0 0 110px;
                    width: 110px;
                    height: 36px;
                    white-space: nowrap;
                }


                /* FINAL PARTY LEDGER DESIGN */

                /* Summary: title above value */
                .party-ledger-card {
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    justify-content: center;
                    gap: 10px;
                    min-height: 110px;
                }

                .party-ledger-card-label {
                    font-size: 20px !important;
                    font-weight: 500;
                    line-height: 1.3;
                    margin: 0 !important;
                }

                .party-ledger-card-value {
                    font-size: 25px !important;
                    font-weight: 600;
                    line-height: 1.3;
                    margin: 0 !important;
                    text-align: left;
                }

                /* Balance column larger */
                .party-ledger-table th:nth-child(8),
                .party-ledger-table td:nth-child(8) {
                    font-size: 15px !important;
                    font-weight: 600 !important;
                }

                /* All three filters same width, one line */
                .party-ledger-actions {
                    display: flex;
                    flex-wrap: nowrap;
                    align-items: center;
                    gap: 10px;
                    white-space: nowrap;
                    overflow-x: auto;
                }

                .party-ledger-actions > .party-ledger-filter {
                    flex: 0 0 140px;
                    width: 140px;
                    min-width: 140px;
                    max-width: 140px;
                }

                .party-ledger-actions > .party-ledger-filter input,
                .party-ledger-actions > .party-ledger-filter select {
                    width: 100%;
                    height: 36px;
                }

                /* Checkboxes aligned vertically */
                .party-ledger-check {
                    display: flex;
                    align-items: center;
                    justify-content: flex-start;
                    flex: 0 0 auto;
                    min-height: 36px;
                    margin: 0;
                    white-space: nowrap;
                }

                /* Reset and Print buttons same size */
                .party-ledger-actions #pl-reset,
                .party-ledger-actions #pl-print {
                    flex: 0 0 110px;
                    width: 110px;
                    min-width: 110px;
                    height: 36px;
                    white-space: nowrap;
                }

                /* Transaction table left and right spacing */
                .party-ledger-table-wrap {
                    margin-left: 15px;
                    margin-right: 15px;
                    width: calc(100% - 30px);
                }

</style>

            <div class="party-ledger">
                <div class="party-ledger-cards">
                    <div class="party-ledger-card">
                        <div class="party-ledger-card-label">Total Debit</div>
                        <div class="party-ledger-card-value" id="pl-debit"></div>
                    </div>
                    <div class="party-ledger-card">
                        <div class="party-ledger-card-label">Total Credit</div>
                        <div class="party-ledger-card-value" id="pl-credit"></div>
                    </div>
                    <div class="party-ledger-card">
                        <div class="party-ledger-card-label">Closing Balance</div>
                        <div class="party-ledger-card-value" id="pl-balance"></div>
                    </div>
                    <div class="party-ledger-card">
                        <div class="party-ledger-card-label">Total Entries</div>
                        <div class="party-ledger-card-value" id="pl-count"></div>
                    </div>
                </div>

                <div class="party-ledger-actions">
                    <div class="party-ledger-filter party-ledger-date-filter">
                        <label>From Date</label><input type="date" id="pl-from">
                    </div>
                    <div class="party-ledger-filter party-ledger-date-filter">
                        <label>To Date</label><input type="date" id="pl-to">
                    </div>
                    <div class="party-ledger-filter">
                        <label>Voucher Type</label>
                        <select id="pl-voucher">
                            <option value="">All Vouchers</option>
                            ${voucherTypes.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}
                        </select>
                    </div>
                    <label class="party-ledger-check">
                        <input type="checkbox" id="pl-show-remarks"> Show GL Remarks
                    </label>
                    <label class="party-ledger-check">
                        <input type="checkbox" id="pl-show-system"> Show System Generated
                    </label>
                    <button class="btn btn-default btn-sm" id="pl-reset">Reset Filters</button>
                    <button class="btn btn-primary btn-sm" id="pl-print">
                        <i class="fa fa-print"></i> Print PDF
                    </button>
                </div>

                <div class="party-ledger-table-wrap">
                    <table class="party-ledger-table">
                        <thead id="pl-head"></thead>
                        <tbody id="pl-rows"></tbody>
                    </table>
                </div>
            </div>
        `);

        function get_filtered_transactions() {
            const from = wrapper.find("#pl-from").val();
            const to = wrapper.find("#pl-to").val();
            const voucher = wrapper.find("#pl-voucher").val();
            const showSystem = wrapper.find("#pl-show-system").is(":checked");

            return transactions.filter(row => {
                const date = String(row.date || "");
                if (from && date < from) return false;
                if (to && date > to) return false;
                if (voucher && row.voucher_type !== voucher) return false;

                if (!showSystem && row.voucher_type === "Journal Entry" &&
                    row.is_system_generated) return false;

                return true;
            });
        }

        function update_summary(rows) {
            const debit = rows.reduce((s, r) => s + Number(r.debit || 0), 0);
            const credit = rows.reduce((s, r) => s + Number(r.credit || 0), 0);

            wrapper.find("#pl-debit").html(money(debit));
            wrapper.find("#pl-credit").html(money(credit));
            wrapper.find("#pl-balance").html(money(debit - credit));
            wrapper.find("#pl-count").text(rows.length);
        }

        function apply_filters() {
            const rows = get_filtered_transactions();
            const showRemarks = wrapper.find("#pl-show-remarks").is(":checked");

            const headers = [
                "Date", "Voucher Type", "Voucher No.",
                "Description", "Account", "Debit", "Credit", "Balance"
            ];

            wrapper.find("#pl-head").html(`
                <tr>${headers.map((h, i) =>
                    `<th class="${["Debit","Credit","Balance"].includes(h) ? "party-ledger-number" : ""}">${h}</th>`
                ).join("")}</tr>
            `);

            const html = rows.map(row => {
                const descriptionParts = [];
                if (row.description) descriptionParts.push(row.description);
                if (showRemarks && row.remarks) descriptionParts.push(row.remarks);
                const description = descriptionParts.join(" | ");

                const cells = [
                    `<td>${esc(row.date || "")}</td>`,
                    `<td>${esc(row.voucher_type)}</td>`,
                    `<td><a class="party-ledger-voucher"
                        data-doctype="${esc(row.voucher_type)}"
                        data-name="${esc(row.voucher_no)}">${esc(row.voucher_no)}</a></td>`,
                    `<td>${esc(description)}</td>`
                ];

                cells.push(
                    `<td>${esc(row.account || "")}</td>`,
                    `<td class="party-ledger-number">${money(row.debit)}</td>`,
                    `<td class="party-ledger-number">${money(row.credit)}</td>`,
                    `<td class="party-ledger-number">${money(row.balance)}</td>`
                );

                return `<tr>${cells.join("")}</tr>`;
            }).join("");

            wrapper.find("#pl-rows").html(html || `
                <tr><td colspan="8" class="party-ledger-empty">
                    No transactions found.
                </td></tr>
            `);

            update_summary(rows);
        }

        wrapper.find("#pl-from, #pl-to, #pl-voucher, #pl-show-remarks, #pl-show-system")
            .on("change", apply_filters);

        wrapper.find("#pl-reset").on("click", () => {
            wrapper.find("#pl-from, #pl-to").val("");
            wrapper.find("#pl-voucher").val("");
            wrapper.find("#pl-show-remarks, #pl-show-system").prop("checked", false);
            apply_filters();
        });

        wrapper.on("click", ".party-ledger-voucher", function() {
            const doctype = this.dataset.doctype;
            const name = this.dataset.name;
            if (doctype && name) frappe.set_route("Form", doctype, name);
        });

        wrapper.find("#pl-print").on("click", () => {
            print_ledger(
                frm,
                get_filtered_transactions(),
                data,
                wrapper.find("#pl-show-remarks").is(":checked")
            );
        });

        apply_filters();
    }

    function print_ledger(frm, rows, data, showRemarks) {
        if (!rows.length) {
            frappe.msgprint("There are no transactions to print.");
            return;
        }

        const win = window.open("", "_blank");
        if (!win) {
            frappe.msgprint("Please allow pop-ups for this ERPNext site.");
            return;
        }

        const letterheads = data.company_letterheads || {};
        const groups = {};

        rows.forEach(row => {
            const company = row.company || "Company Not Specified";
            if (!groups[company]) groups[company] = [];
            groups[company].push(row);
        });

        const sections = Object.keys(groups).sort().map(company => {
            const list = groups[company];
            const debit = list.reduce((s, r) => s + Number(r.debit || 0), 0);
            const credit = list.reduce((s, r) => s + Number(r.credit || 0), 0);
            const lh = letterheads[company] || {};

            const headings = [
                "Date", "Voucher Type", "Voucher No.",
                "Description", "Account", "Debit", "Credit", "Balance"
            ];

            const body = list.map(row => {
                const descriptionParts = [];
                if (row.description) descriptionParts.push(row.description);
                if (showRemarks && row.remarks) descriptionParts.push(row.remarks);
                const description = descriptionParts.join(" | ");

                const cells = [
                    `<td>${esc(row.date || "")}</td>`,
                    `<td>${esc(row.voucher_type || "")}</td>`,
                    `<td>${esc(row.voucher_no || "")}</td>`,
                    `<td class="description">${esc(description)}</td>`
                ];

                cells.push(
                    `<td>${esc(row.account || "")}</td>`,
                    `<td class="number">${money(row.debit)}</td>`,
                    `<td class="number">${money(row.credit)}</td>`,
                    `<td class="number">${money(row.balance)}</td>`
                );

                return `<tr>${cells.join("")}</tr>`;
            }).join("");

            return `
                <section class="company-section">
                    <div class="letterhead">${lh.content || ""}</div>
                    <h2>Party Ledger</h2>
                    <div class="party-info">
                        <strong>${esc(frm.doctype)}:</strong> ${esc(frm.doc.name)}
                        <span class="company-name">${esc(company)}</span>
                    </div>
                    <div class="summary">
                        <div><small>Total Debit</small><strong>${money(debit)}</strong></div>
                        <div><small>Total Credit</small><strong>${money(credit)}</strong></div>
                        <div><small>Closing Balance</small><strong>${money(debit - credit)}</strong></div>
                        <div><small>Total Entries</small><strong>${list.length}</strong></div>
                    </div>
                    <table>
                        <thead><tr>${headings.map((h, i) =>
                            `<th class="${["Debit","Credit","Balance"].includes(h) ? "number" : ""}">${h}</th>`
                        ).join("")}</tr></thead>
                        <tbody>${body}</tbody>
                    </table>
                    ${lh.footer ? `<div class="letterhead-footer">${lh.footer}</div>` : ""}
                </section>
            `;
        }).join("");

        win.document.open();
        win.document.write(`
            <!DOCTYPE html>
            <html><head><meta charset="utf-8">
            <title>Party Ledger - ${esc(frm.doc.name)}</title>
            <style>
                @page { size:A4 portrait; margin:12mm; }
                * { box-sizing:border-box; }
                body { font-family:Arial,sans-serif; font-size:9px; color:#222; }
                .company-section { page-break-after:always; }
                .company-section:last-child { page-break-after:auto; }
                .letterhead { margin-bottom:10px; }
                .letterhead img,.letterhead-footer img { max-width:100%; height:auto; }
                h2 { text-align:center; text-decoration:underline; font-size:16px; }
                .party-info { margin:10px 0; font-size:10px; }
                .company-name { float:right; font-weight:bold; }
                .summary { display:grid; grid-template-columns:repeat(4,1fr); gap:7px; margin:12px 0; }
                .summary div { border:1px solid #bbb; padding:8px; }
                .summary small { display:block; color:#555; margin-bottom:5px; }
                .summary strong { font-size:10px; }
                table { width:100%; border-collapse:collapse; table-layout:auto; }
                th,td { border:1px solid #aaa; padding:5px 4px; vertical-align:top; }
                th { background:#eee; text-align:left; }
                td.description { white-space:normal; overflow-wrap:anywhere; }
                td.number,th.number { text-align:right; white-space:nowrap; }
                .letterhead-footer { margin-top:12px; }
                tr { page-break-inside:avoid; }
                @media print {
                    body { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
                }
            </style></head>
            <body>
                ${sections}
                <script>
                    window.onload = function() { window.focus(); window.print(); };
                <\/script>
            </body></html>
        `);
        win.document.close();
    }
})();
