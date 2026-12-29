# Fresnel Manometer — Game Design Document

## 1. High Concept
**Fresnel Manometer** is an atmospheric 2D optical-pressure puzzle game set inside a brass-and-glass cliffside lighthouse instrument chamber. Players rotate stepped **Fresnel prisms** to bend and concentrate light from a central **beacon** into pressurized glass **manometers**. Holding every manometer inside its target pressure band ignites the lighthouse and clears the fog.

## 2. Game Objectives
- **Primary Goal**: Route the beacon's light beam into all target manometers so each pressure column stabilizes inside its target green/gold band (`targetMin` to `targetMax`) for the required hold duration (`holdTime`).
- **Secondary Goal (Mastery)**: Complete chambers with minimal prism rotations and zero valve bursts.
- **Failure Condition**: Allowing a manometer to exceed its `criticalMax` pressure triggers a steam valve burst, resetting the chamber (or draining stability).

## 3. Core Mechanic: Beacon → Prism → Manometer

### 3.1 Beacon (Emitter)
- Casts a coherent light ray from a fixed position and angle.
- Carries an initial **intensity** (`I = 1.0`, normalized) and **wavelength color** (`amber`, `cyan`, or `white`).
- Ray travels in a straight line until it hits a **Prism**, a **Manometer Receiver**, or the chamber boundary.

### 3.2 Fresnel Prism (Router & Concentrator)
- Placed on brass gimbals throughout the chamber.
- Players click/drag or use `Q`/`E` (or arrow keys when selected) to rotate a prism.
- Each prism defines:
  - `position` (`x`, `y`)
  - `radius` (hit/refraction zone)
  - `angle` (orientation in radians)
  - `gain` (Fresnel focusing multiplier, e.g., `1.0` to `1.4`)
- When a ray strikes a prism, it exits along the prism's refracted direction with updated intensity `I_out = min(2.0, I_in * gain)`.

### 3.3 Manometer (Pressure Gauge Collector)
- Receives absorbed light intensity `I_absorbed` from any intersecting ray.
- Pressure `P` evolves continuously every simulation tick according to a simple first-order bleed-off model:

$$\frac{dP}{dt} = k_{\text{in}} \cdot I_{\text{absorbed}} - k_{\text{leak}} \cdot P$$

  - `k_in`: Pressure build rate per unit of light intensity.
  - `k_leak`: Natural pressure bleed rate through the release valve.
  - Equilibrium pressure when lit is $P_{\text{eq}} = \frac{k_{\text{in}} \cdot I_{\text{absorbed}}}{k_{\text{leak}}}$.
- **Pressure States**:
  - **Under-pressure** (`P < targetMin`): Column is low; lock progress decays.
  - **Balanced / In-Band** (`targetMin ≤ P ≤ targetMax`): Gauge illuminates; lock timer advances toward `1.0`.
  - **Over-pressure** (`P > criticalMax`): Valve bursts; player must realign and retry.

## 4. Core Loop
1. **Observe** the beacon's starting beam and the unlit manometers.
2. **Rotate** Fresnel prisms to guide and focus the beam into each receiver.
3. **Balance** pressure by tuning beam alignment (and managing leak vs. gain).
4. **Hold** all manometers in their target band simultaneously until the chamber locks.
5. **Advance** to the next chamber with more prisms, tighter bands, or dual receivers.

## 5. Planned Progression
- **Chamber I**: Single prism, single manometer — learn rotation and pressure build.
- **Chamber II**: Two-prism relay — bend the beam around a brass bulkhead.
- **Chamber III+**: Beam splitters, wavelength filters, and pulsed attenuators (future milestones).
