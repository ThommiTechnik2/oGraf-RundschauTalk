#!/bin/bash
# Beendet Grafik-Server und CasparCG, falls das Startfenster nicht mehr da ist.
# Im Normalfall genügt Ctrl+C im Fenster des Startskripts.
echo "Beende Rundschau Talk …"
pkill -f "grafik_server.py"                  && echo "  Grafik-Server beendet"
pkill -f "Rundschau Talk starten.sh"         && echo "  Startskript beendet"
pkill -f "casparcg-server"                   && echo "  CasparCG beendet"
sleep 1
pgrep -f "grafik_server.py|casparcg-server" >/dev/null \
  && echo "  Es läuft noch etwas – anzeigen mit: pgrep -fl 'grafik_server|casparcg'" \
  || echo "  Alles beendet."
