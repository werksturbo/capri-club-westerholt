/* ==========================================
   CCW POPUP - TEILEMARKT
   Zentrale, seitenunabhängige Popup-Funktion
   mit E-Mail-Versand über FormSubmit.
   ========================================== */

(function () {
    "use strict";

    /*
     * popups.js liegt im Ordner /js/.
     * Die Pfade werden von dort aus ermittelt, damit das Popup
     * sowohl auf der Startseite als auch unter /pages/ funktioniert.
     */
    const scriptElement = document.currentScript;
    const scriptUrl = scriptElement
        ? new URL(scriptElement.src, document.baseURI)
        : new URL("js/popups.js", document.baseURI);

    const popupDatei = new URL("../popups/popup-teilemarkt.html", scriptUrl).href;
    const popupCssDatei = new URL("../css/teilemarkt.css", scriptUrl).href;

    /* Zieladresse der Händleranmeldungen */
    const formSubmitEndpoint = "https://formsubmit.co/ajax/dirk.zentara@freenet.de";

    let popupGeladen = false;
    let cssGeladen = false;

    function ladePopupCSS() {
        if (cssGeladen) return;

        const bereitsVorhanden = Array.from(
            document.querySelectorAll('link[rel="stylesheet"]')
        ).some(link => link.href === popupCssDatei);

        if (!bereitsVorhanden) {
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = popupCssDatei;
            link.setAttribute("data-ccw-teilemarkt-css", "true");
            document.head.appendChild(link);
        }

        cssGeladen = true;
    }

    function setzeStatus(form, nachricht, typ) {
        const status = form.querySelector("#teilemarktStatus");
        if (!status) return;

        status.textContent = nachricht;
        status.style.color = typ === "erfolg" ? "#176b37" : "#b42318";
        status.style.fontWeight = "600";
    }

    function setzeSendeZustand(button, aktiv) {
        if (!button) return;

        if (aktiv) {
            if (!button.dataset.originalText) {
                button.dataset.originalText = button.textContent.trim();
            }
            button.disabled = true;
            button.textContent = "Anmeldung wird gesendet …";
        } else {
            button.disabled = false;
            button.textContent = button.dataset.originalText || "Anmeldung absenden";
        }
    }

    function bereiteFormularBeimOeffnenVor() {
        const form = document.getElementById("teilemarktForm");
        if (!form || form.dataset.sent !== "true") return;

        form.reset();
        delete form.dataset.sent;

        const button = form.querySelector('button[type="submit"]');
        if (button) {
            button.disabled = false;
            button.textContent = button.dataset.originalText || "Anmeldung absenden";
        }

        const status = form.querySelector("#teilemarktStatus");
        if (status) {
            status.textContent = "";
            status.style.color = "";
            status.style.fontWeight = "";
        }
    }

    window.openTeilemarktPopup = async function () {
        ladePopupCSS();

        if (!popupGeladen) {
            try {
                const antwort = await fetch(popupDatei, { cache: "no-cache" });
                if (!antwort.ok) {
                    throw new Error("Popup konnte nicht geladen werden. HTTP-Status: " + antwort.status);
                }

                const html = await antwort.text();
                if (!html.trim()) throw new Error("Die Popup-Datei ist leer.");

                const container = document.createElement("div");
                container.id = "teilemarktPopupContainer";
                container.innerHTML = html;
                document.body.appendChild(container);

                popupGeladen = true;
                setupTeilemarktPopup();
            } catch (fehler) {
                console.error("CCW Teilemarkt-Popup:", fehler);
                alert("Die Anmeldung zum Teilemarkt konnte nicht geladen werden.");
                return;
            }
        }

        const popup = document.getElementById("teilemarktPopup");
        if (!popup) {
            console.error("CCW Teilemarkt-Popup: Element #teilemarktPopup wurde nicht gefunden.");
            return;
        }

        bereiteFormularBeimOeffnenVor();
        popup.classList.add("aktiv");
        popup.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";

        const name = document.getElementById("teilemarktName");
        if (name) setTimeout(() => name.focus(), 100);
    };

    window.closeTeilemarktPopup = function () {
        const popup = document.getElementById("teilemarktPopup");
        if (popup) {
            popup.classList.remove("aktiv");
            popup.setAttribute("aria-hidden", "true");
        }
        document.body.style.overflow = "";
    };

    function setupTeilemarktPopup() {
        const popup = document.getElementById("teilemarktPopup");
        if (!popup) return;

        popup.addEventListener("click", function (event) {
            if (event.target === popup) window.closeTeilemarktPopup();
        });

        const form = document.getElementById("teilemarktForm");
        if (!form) {
            console.error("CCW Teilemarkt-Popup: Formular #teilemarktForm wurde nicht gefunden.");
            return;
        }

        form.addEventListener("submit", async function (event) {
            event.preventDefault();

            if (!form.reportValidity()) return;

            const button = form.querySelector('button[type="submit"]');
            const formData = new FormData(form);
            const email = String(formData.get("email") || "").trim();

            const daten = {
                name: String(formData.get("name") || "").trim(),
                email: email,
                telefon: String(formData.get("telefon") || "").trim() || "Nicht angegeben",
                platz: String(formData.get("platz") || "").trim() || "Keine Angabe",
                anmeldung: String(formData.get("anmeldung") || ""),
                _honey: String(formData.get("_honey") || ""),
                _subject: "Händleranmeldung – CCW-Teilemarkt 2027",
                _replyto: email,
                _template: "table",
                _url: window.location.href
            };

            setzeSendeZustand(button, true);
            setzeStatus(form, "Deine Anmeldung wird sicher übermittelt …", "info");

            try {
                const antwort = await fetch(formSubmitEndpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify(daten)
                });

                const rueckmeldung = await antwort.json().catch(() => ({}));
                const serverFehler = rueckmeldung.success === false || rueckmeldung.success === "false";

                if (!antwort.ok || serverFehler) {
                    throw new Error(rueckmeldung.message || ("HTTP-Status " + antwort.status));
                }

                form.dataset.sent = "true";
                setzeStatus(
                    form,
                    "Vielen Dank! Deine Händleranmeldung wurde übermittelt. Dirk Zentara erhält die Angaben per E-Mail.",
                    "erfolg"
                );

                if (button) {
                    button.disabled = true;
                    button.textContent = "Erfolgreich übermittelt";
                }
            } catch (fehler) {
                console.error("CCW Teilemarkt – Mailversand:", fehler);
                setzeStatus(
                    form,
                    "Leider konnte die Anmeldung gerade nicht versendet werden. Bitte prüfe Deine Internetverbindung und versuche es erneut oder nutze den Kontakt per E-Mail.",
                    "fehler"
                );
                setzeSendeZustand(button, false);
            }
        });
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") window.closeTeilemarktPopup();
    });
})();
