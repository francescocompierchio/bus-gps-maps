# Bus GPS — Ricerca di vie, civici e luoghi in Italia

Snapshot 26 dicembre 2026: estratto Italy di Geofabrik (OpenStreetMap), MD5 2ce559385a320820bb6e09d4625903a1. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Dato originale](https://download.geofabrik.de/europe/italy.html). Nessun numero civico inventato.

`address-index-v1.json` descrive i pacchetti immutabili `addresses-it-*.bin` e le celle geografiche di 0,2°. Ogni cella indica nome del pacchetto, offset, dimensione compressa, SHA-256, dimensione non compressa e numero delle righe. Il membro è un array JSON compresso gzip. Schema righe: tipo, nome, via, civico, città (se fornita nella fonte), CAP, categoria, lat/lon × 1.000.000. Le vie corrispondono a punti del tracciato mappato; i civici sono esclusivamente quelli registrati nel dato; gli edifici/luoghi non costituiscono accessi veicolari certificati.

Il dispositivo scarica solo celle dell'area cercata; la ricerca del testo avviene localmente e le celle già scaricate vengono conservate in cache. Il database geografico è a copertura nazionale, non mondiale e non completo di ogni civico. La cache non equivale a un download offline dell'intero stradario.

Due riferimenti locali supplementari, separati dal database OSM: [Multisala Corso, Corso Roma 7](https://www.multisalacorso.com/contatti/) (coordinate dichiarate nella pagina ufficiale); [Via dei Tulipani](https://comune.cerignola.fg.it/vivere-il-comune/stradario/) (denominazione comunale e [punto indicativo sulla via](https://www.italiamappe.it/stradario/cerignola/via-dei-tulipani/)). Non vengono attribuiti civici non documentati a questo punto.

La selezione di un risultato non autorizza la guida; il motore per pullman mantiene tutti i controlli dell'itinerario.

Un progetto di Francesco Compierchio.
