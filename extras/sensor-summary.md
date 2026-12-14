# Sensor summary: hardware twin components

> A hardware twin of this system is currently under development and in progress.
> Components are procured. **Roles below are candidates, not decisions.** Wiring, firmware and the data link to the dashboard are not yet decided. No measurements or results exist.

| Component (qty) | What it is (from datasheet) | Interface / standard | Candidate role | Ref |
|---|---|---|---|---|
| ESP32 development board (1) | 2.4 GHz Wi-Fi + Bluetooth SoC with PWM peripherals | IEEE 802.11 b/g/n | Controller; link to dashboard | Espressif ESP32 Series Datasheet v5.2; IEEE Std 802.11-2024 |
| RC522 RFID reader/writer module (1) | NXP MFRC522 13.56 MHz reader, typical range up to 50 mm (antenna-dependent) | ISO/IEC 14443 A / MIFARE; SPI to host | Worker or item identity at a station | NXP MFRC522 data sheet Rev. 3.9 (2016) |
| NTAG213 NFC sticker tags, 25 mm (5) | NFC Forum Type 2 Tag, 144 bytes user memory, 106 kbit/s | ISO/IEC 14443 Type A (anticollision per ISO/IEC 14443-3:2018) | Item or worker tags | NXP NTAG213/215/216 data sheet Rev. 3.2 (2015) |
| 200 RPM 12 V DC geared motor (1) | Centre-shaft geared motor | — | Belt drive | Supplier listing |
| L298 2 A dual motor driver module (1) | Dual full-bridge driver, TTL-level inputs, enable inputs | PWM from ESP32 | Motor speed/direction | ST L298 datasheet DS0218 Rev. 5 (2023) |
| IR sensor modules (2) | Generic IR reflective modules | Digital output | Item presence at a belt position | Supplier listing |
| LM393 slot sensor, 10 mm (1) | Photo-interrupter module using the LM393 dual comparator | Digital pulse output | Pulse counting (e.g. pulley rotation → belt speed) | TI LM393 datasheet SLCS005AH (2025) |
| Belt 4 cm × 60 cm, pulleys ×2, L-clamps ×3 | Mechanical parts | — | Physical belt | — |
| 12 V 2 A adapter, breadboard, jumper wires | Power and prototyping | — | Supply and wiring | — |

## Not in the current parts list
The ideas document also names **cameras** (attention tracking), **wearables** (heart rate, accelerometer) and **barcode scanners** (item ID). None are in the purchase, so features that depend on them cannot run on the twin as bought.

## Open decision
Dashboard belt speed is in **units/min**; the twin measures **rotation**. A conversion rule (e.g. pulses per item, or belt length per item) must be decided and added to the Decisions Log.
