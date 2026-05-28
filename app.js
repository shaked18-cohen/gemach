/**
 * מערכת ניהול גמ"ח קופסאות בריחה ומנעולים
 * קובץ הלוגיקה הראשי - app.js
 */

// --- נתוני ברירת מחדל (Mock Data) - ריקים כעת כדי לאפשר התחלה נקייה למשתמש ---
const DEFAULT_BOXES = [];
const DEFAULT_LOCKS = [];
const DEFAULT_LOANS = [];

// חישוב תאריך השבת הקרובה לצורך ברירת מחדל בטפסים
const getNextShabbat = (weeksAhead = 0) => {
    const date = new Date();
    const day = date.getDay();
    const daysUntilShabbat = (6 - day + 7) % 7 + (weeksAhead * 7);
    date.setDate(date.getDate() + daysUntilShabbat);
    return date.toISOString().split('T')[0];
};

// --- ניהול ה-State של האפליקציה ---
let appState = {
    boxes: [],
    locks: [],
    loans: [],
    currentDate: new Date() // התאריך הנוכחי המוצג בלוח השנה
};

// טעינת מידע מ-LocalStorage או שימוש בנתוני ברירת מחדל
function initStorage() {
    const storedBoxes = localStorage.getItem("gemach_boxes");
    const storedLocks = localStorage.getItem("gemach_locks");
    const storedLoans = localStorage.getItem("gemach_loans");

    if (storedBoxes) {
        appState.boxes = JSON.parse(storedBoxes);
    } else {
        appState.boxes = [...DEFAULT_BOXES];
        saveBoxesToStorage();
    }

    if (storedLocks) {
        appState.locks = JSON.parse(storedLocks);
    } else {
        appState.locks = [...DEFAULT_LOCKS];
        saveLocksToStorage();
    }

    if (storedLoans) {
        appState.loans = JSON.parse(storedLoans);
    } else {
        appState.loans = [...DEFAULT_LOANS];
        saveLoansToStorage();
    }

    // עדכון סטטוס הקופסאות בהתאם להשאלות הפעילות
    updateBoxesStatusFromActiveLoans();
}

function saveBoxesToStorage() {
    localStorage.setItem("gemach_boxes", JSON.stringify(appState.boxes));
}

function saveLocksToStorage() {
    localStorage.setItem("gemach_locks", JSON.stringify(appState.locks));
}

function saveLoansToStorage() {
    localStorage.setItem("gemach_loans", JSON.stringify(appState.loans));
}

// עדכון סטטוס קופסאות (available או loaned) לפי השאלות פעילות כעת
function updateBoxesStatusFromActiveLoans() {
    // שלב א': איפוס כל הקופסאות ל-"available"
    appState.boxes.forEach(b => b.status = "available");
    
    // שלב ב': סימון קופסאות שמשוייכות להשאלה פעילה כ-"loaned"
    appState.loans.forEach(loan => {
        if (loan.status === "active") {
            loan.boxes.forEach(boxId => {
                const box = appState.boxes.find(b => b.id === boxId);
                if (box) {
                    box.status = "loaned";
                }
            });
        }
    });
    saveBoxesToStorage();
}

// --- פונקציות חישוב וסטטיסטיקה ---
function updateDashboardStats() {
    const totalBoxes = appState.boxes.length;
    const loanedBoxes = appState.boxes.filter(b => b.status === "loaned").length;
    const availableBoxes = totalBoxes - loanedBoxes;
    
    // חישוב סך המושבים הזמינים כעת (רק קופסאות פנויות)
    const totalSeats = appState.boxes
        .filter(b => b.status === "available")
        .reduce((sum, b) => sum + parseInt(b.seats || 0), 0);

    // פירוט גדלים
    const largeTotal = appState.boxes.filter(b => b.size === "large").length;
    const largeLoaned = appState.boxes.filter(b => b.size === "large" && b.status === "loaned").length;
    const largeAvailable = largeTotal - largeLoaned;

    const smallTotal = appState.boxes.filter(b => b.size === "small").length;
    const smallLoaned = appState.boxes.filter(b => b.size === "small" && b.status === "loaned").length;
    const smallAvailable = smallTotal - smallLoaned;

    // חישוב מנעולים
    const totalLocksCount = appState.locks.reduce((sum, l) => sum + parseInt(l.qty || 0), 0);
    // מנעולים בשימוש = סכום המנעולים שנדרשים על ידי קופסאות שמושאלות כרגע
    let locksInUse = 0;
    appState.boxes.filter(b => b.status === "loaned").forEach(b => {
        if (b.locks && Array.isArray(b.locks)) {
            locksInUse += b.locks.length;
        }
    });

    // עדכון ה-DOM
    document.getElementById("stat-total-boxes").innerText = totalBoxes;
    document.getElementById("stat-available-boxes").innerText = availableBoxes;
    document.getElementById("stat-loaned-boxes").innerText = loanedBoxes;
    document.getElementById("stat-total-seats").innerText = totalSeats;

    document.getElementById("detail-large-boxes").innerText = `${largeAvailable} פנויות / ${largeLoaned} מושאלות`;
    document.getElementById("detail-small-boxes").innerText = `${smallAvailable} פנויות / ${smallLoaned} מושאלות`;
    document.getElementById("detail-locks").innerText = `${totalLocksCount} סה"כ (${locksInUse} בשימוש)`;
}

// --- ניהול הטאבים (Tabs) ---
function initTabs() {
    const tabButtons = document.querySelectorAll(".tab-btn");
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            tabButtons.forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
            
            btn.classList.add("active");
            const targetId = btn.getAttribute("data-tab");
            document.getElementById(targetId).classList.add("active");
        });
    });
}

// --- ניהול לוח השנה ---
const HebrewMonths = [
    "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
    "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"
];

function renderCalendar() {
    const year = appState.currentDate.getFullYear();
    const month = appState.currentDate.getMonth();

    // כתיבת החודש והשנה בכותרת
    document.getElementById("current-month-year").innerText = `${HebrewMonths[month]} ${year}`;

    const daysGrid = document.getElementById("calendar-days-grid");
    daysGrid.innerHTML = "";

    // היום הראשון בחודש
    const firstDayIndex = new Date(year, month, 1).getDay();
    // סך הכל ימים בחודש הנוכחי
    const totalDays = new Date(year, month + 1, 0).getDate();
    // ימים בחודש הקודם (למילוי תחילת לוח השנה)
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    // יצירת ימים מחודש קודם
    for (let i = firstDayIndex - 1; i >= 0; i--) {
        const dayNum = prevMonthTotalDays - i;
        createDayCell(dayNum, true, true);
    }

    // יצירת ימי החודש הנוכחי
    for (let day = 1; day <= totalDays; day++) {
        // בדיקה באיזה יום בשבוע מדובר
        const dateObj = new Date(year, month, day);
        const dayOfWeek = dateObj.getDay(); // 0 = ראשון, 6 = שבת
        const isShabbat = (dayOfWeek === 6);

        createDayCell(day, false, isShabbat, dateObj);
    }

    // השלמה לחודש הבא כדי לשמור על מבנה רשת של 6 שורות (42 תאים)
    const totalCells = daysGrid.children.length;
    const remainingCells = 42 - totalCells;
    for (let day = 1; day <= remainingCells; day++) {
        createDayCell(day, true, false);
    }
}

function createDayCell(dayNum, isOtherMonth, isShabbat, dateObj = null) {
    const daysGrid = document.getElementById("calendar-days-grid");
    const cell = document.createElement("div");
    cell.className = "calendar-day-cell";
    if (isOtherMonth) cell.classList.add("other-month");
    if (isShabbat) cell.classList.add("shabbat");

    // מספר היום
    const numSpan = document.createElement("span");
    numSpan.className = "day-number";
    numSpan.innerText = dayNum;
    cell.appendChild(numSpan);

    if (isShabbat && !isOtherMonth && dateObj) {
        const dateString = dateObj.toISOString().split('T')[0];
        
        // בדיקה האם יש השאלה פעילה בשבת זו
        const activeLoan = appState.loans.find(l => l.shabbatDate === dateString && l.status === "active");

        if (activeLoan) {
            cell.classList.add("booked");
            
            // תגית שם המשאיל
            const tag = document.createElement("div");
            tag.className = "borrower-tag";
            tag.innerText = activeLoan.borrowerName;
            cell.appendChild(tag);

            // לחיצה מציגה את פרטי ההשאלה
            cell.addEventListener("click", () => {
                showLoanDetails(activeLoan.id);
            });
        } else {
            cell.classList.add("free");
            
            // לחיצה פותחת טופס השאלה חדש עם התאריך מוזן מראש
            cell.addEventListener("click", () => {
                openNewLoanModal(dateString);
            });
        }
    }

    daysGrid.appendChild(cell);
}

// --- ניהול רשימת השאלות בטבלה ---
function renderLoansTable() {
    const tbody = document.getElementById("loans-table-body");
    tbody.innerHTML = "";

    // מיון השאלות לפי תאריך יורד (החדש ביותר למעלה)
    const sortedLoans = [...appState.loans].sort((a, b) => b.shabbatDate.localeCompare(a.shabbatDate));

    if (sortedLoans.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-secondary);">אין השאלות רשומות במערכת.</td></tr>`;
        return;
    }

    sortedLoans.forEach(loan => {
        const tr = document.createElement("tr");

        // רשימת שמות קופסאות מושאלות
        const boxNames = loan.boxes.map(boxId => {
            const box = appState.boxes.find(b => b.id === boxId);
            return box ? `${box.name} (${box.size === 'large' ? 'גדול' : 'קטן'})` : "קופסה לא ידועה";
        }).join(", ");

        const datePartsShabbat = loan.shabbatDate.split('-');
        const formattedShabbat = `${datePartsShabbat[2]}/${datePartsShabbat[1]}/${datePartsShabbat[0]}`;

        const datePartsReturn = loan.returnDate.split('-');
        const formattedReturn = `${datePartsReturn[2]}/${datePartsReturn[1]}/${datePartsReturn[0]}`;

        const statusBadge = loan.status === "active" 
            ? `<span class="badge badge-warning">פעיל (אצל המשאיל)</span>` 
            : `<span class="badge badge-success">הוחזר</span>`;

        // כפתור פעולה
        let actionsHtml = `<button class="btn btn-secondary btn-sm" onclick="showLoanDetails('${loan.id}')"><i class="fa-solid fa-eye"></i> צפייה</button>`;
        
        tr.innerHTML = `
            <td data-label="משאיל"><strong>${loan.borrowerName}</strong></td>
            <td data-label="טלפון">${loan.phone}</td>
            <td data-label="קופסאות"><span class="text-secondary" title="${boxNames}">${loan.boxes.length} קופסאות (${boxNames.substring(0, 25)}${boxNames.length > 25 ? '...' : ''})</span></td>
            <td data-label="תאריך אירוע">${formattedShabbat}</td>
            <td data-label="החזרה משוער">${formattedReturn}</td>
            <td data-label="סטטוס">${statusBadge}</td>
            <td data-label="פעולות">${actionsHtml}</td>
        `;

        tbody.appendChild(tr);
    });
}

// --- ניהול רשימת מלאי קופסאות ומנעולים ---
function renderInventoryTables() {
    // 1. קופסאות בריחה
    const boxesTbody = document.getElementById("boxes-table-body");
    boxesTbody.innerHTML = "";

    appState.boxes.forEach(box => {
        const tr = document.createElement("tr");

        const sizeLabel = box.size === "large" 
            ? `<span class="badge badge-info">גדול</span>` 
            : `<span class="badge badge-secondary">קטן</span>`;

        const statusLabel = box.status === "available"
            ? `<span class="badge badge-success">פנוי במלאי</span>`
            : `<span class="badge badge-warning">מושאל כעת</span>`;

        const locksRequired = box.locks && box.locks.length > 0
            ? box.locks.map(l => `<span class="badge badge-secondary">${l}</span>`).join(" ")
            : `<span class="text-secondary">ללא מנעולים</span>`;

        tr.innerHTML = `
            <td data-label="שם הקופסה"><strong>${box.name}</strong></td>
            <td data-label="גודל">${sizeLabel}</td>
            <td data-label="מושבים">${box.seats} שחקנים</td>
            <td data-label="מנעולים">${locksRequired}</td>
            <td data-label="סטטוס">${statusLabel}</td>
            <td data-label="פעולות">
                <button class="btn btn-secondary btn-sm" onclick="deleteBox('${box.id}')" style="background: rgba(239, 68, 68, 0.1); color: var(--danger);"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        boxesTbody.appendChild(tr);
    });

    // 2. מנעולים
    const locksTbody = document.getElementById("locks-table-body");
    locksTbody.innerHTML = "";

    appState.locks.forEach(lock => {
        const tr = document.createElement("tr");

        // ספירת מנעולים בשימוש כעת
        let inUse = 0;
        appState.boxes.filter(b => b.status === "loaned").forEach(b => {
            if (b.locks && Array.isArray(b.locks)) {
                inUse += b.locks.filter(l => l === lock.name).length;
            }
        });

        const available = Math.max(0, lock.qty - inUse);

        tr.innerHTML = `
            <td data-label="סוג מנעול"><strong>${lock.name}</strong></td>
            <td data-label="כמות כוללת">${lock.qty} יחידות</td>
            <td data-label="בשימוש"><span class="badge badge-warning">${inUse} בשימוש</span></td>
            <td data-label="זמין במלאי"><span class="badge badge-success">${available} פנויים</span></td>
            <td data-label="פעולות">
                <button class="btn btn-secondary btn-sm" onclick="deleteLock('${lock.id}')" style="background: rgba(239, 68, 68, 0.1); color: var(--danger);"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        locksTbody.appendChild(tr);
    });
}

// --- מחיקת קופסה / מנעול ---
window.deleteBox = function(id) {
    if (confirm("האם אתה בטוח שברצונך למחוק קופסה זו מהמלאי?")) {
        appState.boxes = appState.boxes.filter(b => b.id !== id);
        saveBoxesToStorage();
        updateBoxesStatusFromActiveLoans();
        updateDashboardStats();
        renderInventoryTables();
        renderCalendar();
    }
};

window.deleteLock = function(id) {
    if (confirm("האם אתה בטוח שברצונך למחוק סוג מנעול זה מהמלאי?")) {
        appState.locks = appState.locks.filter(l => l.id !== id);
        saveLocksToStorage();
        renderInventoryTables();
        updateDashboardStats();
    }
};

// --- ניהול חלונות קופצים (Modals) ---
function initModals() {
    // כפתור סגירה לכל המודאלים
    const closeBtns = document.querySelectorAll(".close-modal-btn, .close-modal-action-btn");
    closeBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".modal").forEach(m => m.classList.remove("active"));
        });
    });

    // לחיצה מחוץ למודאל סוגרת אותו
    window.addEventListener("click", (e) => {
        if (e.target.classList.contains("modal")) {
            e.target.classList.remove("active");
        }
    });

    // פתיחת מודאל השאלה חדשה
    document.getElementById("open-new-loan-btn").addEventListener("click", () => {
        openNewLoanModal();
    });

    // פתיחת מודאל הוספת קופסה
    document.getElementById("open-new-box-btn").addEventListener("click", () => {
        // מילוי רשימת המנעולים לבחירה
        const container = document.getElementById("box-locks-selection");
        container.innerHTML = "";
        
        if (appState.locks.length === 0) {
            container.innerHTML = `<span class="text-secondary">אין מנעולים במלאי. הוסף תחילה מנעולים בטבלה למטה.</span>`;
        } else {
            appState.locks.forEach(lock => {
                container.innerHTML += `
                    <label class="checkbox-item">
                        <input type="checkbox" name="box-lock-item" value="${lock.name}">
                        <span>${lock.name}</span>
                    </label>
                `;
            });
        }
        document.getElementById("new-box-modal").classList.add("active");
    });

    // פתיחת מודאל הוספת מנעול
    document.getElementById("open-new-lock-btn").addEventListener("click", () => {
        document.getElementById("new-lock-modal").classList.add("active");
    });

    // --- הגשת טפסים (Form Submissions) ---
    
    // 1. שמירת מנעול חדש
    document.getElementById("new-lock-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("lock-name").value.trim();
        const qty = parseInt(document.getElementById("lock-qty").value);

        if (name && qty > 0) {
            const newLock = {
                id: "lock_" + Date.now(),
                name: name,
                qty: qty
            };
            appState.locks.push(newLock);
            saveLocksToStorage();
            renderInventoryTables();
            updateDashboardStats();
            document.getElementById("new-lock-modal").classList.remove("active");
            document.getElementById("new-lock-form").reset();
        }
    });

    // 2. שמירת קופסה חדשה
    document.getElementById("new-box-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("box-name").value.trim();
        const size = document.getElementById("box-size").value;
        const seats = parseInt(document.getElementById("box-seats").value);
        
        // קבלת מנעולים שנבחרו
        const checkedLocks = [];
        document.querySelectorAll('input[name="box-lock-item"]:checked').forEach(cb => {
            checkedLocks.push(cb.value);
        });

        if (name && seats > 0) {
            const newBox = {
                id: "box_" + Date.now(),
                name: name,
                size: size,
                seats: seats,
                locks: checkedLocks,
                status: "available"
            };
            appState.boxes.push(newBox);
            saveBoxesToStorage();
            renderInventoryTables();
            updateDashboardStats();
            document.getElementById("new-box-modal").classList.remove("active");
            document.getElementById("new-box-form").reset();
        }
    });

    // 3. שמירת השאלה חדשה
    document.getElementById("new-loan-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("borrower-name").value.trim();
        const phone = document.getElementById("borrower-phone").value.trim();
        const shabbatDate = document.getElementById("loan-shabbat-date").value;
        const returnDate = document.getElementById("return-date").value;
        const notes = document.getElementById("loan-notes").value.trim();

        // קבלת קופסאות שנבחרו
        const checkedBoxes = [];
        document.querySelectorAll('input[name="loan-box-item"]:checked').forEach(cb => {
            checkedBoxes.push(cb.value);
        });

        if (checkedBoxes.length === 0) {
            alert("חובה לבחור לפחות קופסה אחת להשאלה!");
            return;
        }

        const newLoan = {
            id: "loan_" + Date.now(),
            borrowerName: name,
            phone: phone,
            boxes: checkedBoxes,
            shabbatDate: shabbatDate,
            returnDate: returnDate,
            notes: notes,
            status: "active"
        };

        appState.loans.push(newLoan);
        saveLoansToStorage();
        updateBoxesStatusFromActiveLoans();
        updateDashboardStats();
        renderCalendar();
        renderLoansTable();
        renderInventoryTables();

        document.getElementById("new-loan-modal").classList.remove("active");
        document.getElementById("new-loan-form").reset();
    });
}

// פתיחת מודאל השאלה חדשה עם הגדרת תאריך אופציונלית
function openNewLoanModal(defaultDate = "") {
    const form = document.getElementById("new-loan-form");
    form.reset();

    // הגדרת תאריך ברירת מחדל אם נמסר
    if (defaultDate) {
        document.getElementById("loan-shabbat-date").value = defaultDate;
        
        // הגדרת תאריך החזרה אוטומטי ליום ראשון שאחרי השבת
        const returnDay = new Date(defaultDate);
        returnDay.setDate(returnDay.getDate() + 1); // +1 day = Sunday
        document.getElementById("return-date").value = returnDay.toISOString().split('T')[0];
    } else {
        // שבת הבאה כברירת מחדל כללית
        const nextShab = getNextShabbat(0);
        document.getElementById("loan-shabbat-date").value = nextShab;
        
        const returnDay = new Date(nextShab);
        returnDay.setDate(returnDay.getDate() + 1);
        document.getElementById("return-date").value = returnDay.toISOString().split('T')[0];
    }

    // האזנה לשינוי תאריך שבת כדי לעדכן אוטומטית את תאריך ההחזרה
    document.getElementById("loan-shabbat-date").onchange = (e) => {
        const val = e.target.value;
        if (val) {
            const rDay = new Date(val);
            rDay.setDate(rDay.getDate() + 1);
            document.getElementById("return-date").value = rDay.toISOString().split('T')[0];
        }
    };

    // מילוי קופסאות פנויות לבחירה
    const boxContainer = document.getElementById("loan-box-selection");
    boxContainer.innerHTML = "";

    const availableBoxes = appState.boxes.filter(b => b.status === "available");

    if (availableBoxes.length === 0) {
        boxContainer.innerHTML = `<span class="text-secondary" style="color: var(--danger);">אין קופסאות פנויות במלאי כרגע! סמן השאלות קודמות כהוחזרו על מנת לפנות קופסאות.</span>`;
    } else {
        availableBoxes.forEach(box => {
            boxContainer.innerHTML += `
                <label class="checkbox-item">
                    <input type="checkbox" name="loan-box-item" value="${box.id}">
                    <span><strong>${box.name}</strong> (${box.size === 'large' ? 'גדול' : 'קטן'}, ${box.seats} שחקנים)</span>
                </label>
            `;
        });
    }

    document.getElementById("new-loan-modal").classList.add("active");
}

// הצגת פרטי השאלה ספציפית
let activeViewingLoanId = null;

window.showLoanDetails = function(loanId) {
    const loan = appState.loans.find(l => l.id === loanId);
    if (!loan) return;

    activeViewingLoanId = loanId;
    const content = document.getElementById("loan-details-content");

    // רשימת קופסאות
    const boxesDetails = loan.boxes.map(boxId => {
        const box = appState.boxes.find(b => b.id === boxId);
        if (box) {
            const locksText = box.locks && box.locks.length > 0 ? ` [מנעולים: ${box.locks.join(', ')}]` : '';
            return `<li><strong>${box.name}</strong> (${box.size === 'large' ? 'גדול' : 'קטן'}, ${box.seats} שחקנים)${locksText}</li>`;
        }
        return `<li>קופסה שהוסרה מהמלאי (מזהה: ${boxId})</li>`;
    }).join("");

    const datePartsShabbat = loan.shabbatDate.split('-');
    const formattedShabbat = `${datePartsShabbat[2]}/${datePartsShabbat[1]}/${datePartsShabbat[0]}`;

    const datePartsReturn = loan.returnDate.split('-');
    const formattedReturn = `${datePartsReturn[2]}/${datePartsReturn[1]}/${datePartsReturn[0]}`;

    content.innerHTML = `
        <div class="details-summary">
            <div class="details-row">
                <span class="details-label">שם המשאיל/ה:</span>
                <span class="details-value"><strong>${loan.borrowerName}</strong></span>
            </div>
            <div class="details-row">
                <span class="details-label">טלפון ליצירת קשר:</span>
                <span class="details-value"><a href="tel:${loan.phone}" style="color: var(--accent-color); font-weight: bold;">${loan.phone}</a></span>
            </div>
            <div class="details-row">
                <span class="details-label">תאריך אירוע (שבת):</span>
                <span class="details-value">${formattedShabbat}</span>
            </div>
            <div class="details-row">
                <span class="details-label">תאריך החזרה מתוכנן:</span>
                <span class="details-value">${formattedReturn}</span>
            </div>
            <div class="details-row">
                <span class="details-label">סטטוס השאלה:</span>
                <span class="details-value ${loan.status === 'active' ? 'loan-status-active' : 'loan-status-returned'}">
                    ${loan.status === 'active' ? 'פעיל (טרם הוחזר)' : 'הוחזר לקמ"ח'}
                </span>
            </div>
            <div class="details-row" style="flex-direction: column; border-bottom: none;">
                <span class="details-label" style="width: 100%; margin-bottom: 8px;">קופסאות שנלקחו:</span>
                <ul class="loan-boxes-list">
                    ${boxesDetails}
                </ul>
            </div>
            ${loan.notes ? `
            <div class="details-row" style="flex-direction: column; border-bottom: none; margin-top: 10px; background: rgba(255,255,255,0.02); padding: 10px; border-radius: 8px; border: 1px solid var(--card-border);">
                <span class="details-label" style="width: 100%;">הערות להשאלה:</span>
                <span class="details-value" style="font-style: italic;">${loan.notes}</span>
            </div>` : ''}
        </div>
    `;

    // שליטה בנראות כפתור ההחזרה במודאל
    const returnBtn = document.getElementById("mark-returned-btn");
    if (loan.status === "active") {
        returnBtn.style.display = "inline-flex";
    } else {
        returnBtn.style.display = "none";
    }

    document.getElementById("loan-details-modal").classList.add("active");
};

// --- החזרת השאלה (שחרור קופסאות למלאי) ---
function initReturnWorkflow() {
    document.getElementById("mark-returned-btn").addEventListener("click", () => {
        if (!activeViewingLoanId) return;

        const loan = appState.loans.find(l => l.id === activeViewingLoanId);
        if (loan) {
            loan.status = "returned";
            saveLoansToStorage();
            
            // עדכון המלאי וסטטיסטיקות
            updateBoxesStatusFromActiveLoans();
            updateDashboardStats();
            renderCalendar();
            renderLoansTable();
            renderInventoryTables();

            document.getElementById("loan-details-modal").classList.remove("active");
            activeViewingLoanId = null;
        }
    });
}

// --- ניווט חודשים בלוח השנה ---
function initCalendarNavigation() {
    document.getElementById("prev-month-btn").addEventListener("click", () => {
        appState.currentDate.setMonth(appState.currentDate.getMonth() - 1);
        renderCalendar();
    });

    document.getElementById("next-month-btn").addEventListener("click", () => {
        appState.currentDate.setMonth(appState.currentDate.getMonth() + 1);
        renderCalendar();
    });
}

// --- פונקציית אתחול ראשית ---
document.addEventListener("DOMContentLoaded", () => {
    initStorage();
    initTabs();
    initCalendarNavigation();
    initModals();
    initReturnWorkflow();
    
    // רינדור ראשוני של המסכים
    updateDashboardStats();
    renderCalendar();
    renderLoansTable();
    renderInventoryTables();
});
