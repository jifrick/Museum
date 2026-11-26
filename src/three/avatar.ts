import * as THREE from 'three';

/**
 * Sleek articulated 3rd-person visitor avatar standing on Y=0.
 */
export class VisitorAvatar {
  public readonly group = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private walkPhase = 0;
  private stepTriggered = false;

  constructor() {
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x262b38,
      roughness: 0.65,
      metalness: 0.08
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe6,
      roughness: 0.72
    });
    const trouserMat = new THREE.MeshStandardMaterial({
      color: 0x1a1d26,
      roughness: 0.78
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe2baa0,
      roughness: 0.6
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.35,
      metalness: 0.75
    });

    // Subtle ground contact shadow disc
    const shadowGeo = new THREE.CircleGeometry(0.36, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.25,
      depthWrite: false
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.015;
    this.group.add(shadow);

    // Legs (pivoting at hip Y = 0.85)
    const legGeo = new THREE.CapsuleGeometry(0.085, 0.62, 6, 10);
    const shoeGeo = new THREE.BoxGeometry(0.14, 0.09, 0.26);

    const buildLeg = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.85, 0);
      const leg = new THREE.Mesh(legGeo, trouserMat);
      leg.position.y = -0.39;
      leg.castShadow = true;
      const shoe = new THREE.Mesh(shoeGeo, coatMat);
      shoe.position.set(0, -0.78, -0.04);
      shoe.castShadow = true;
      pivot.add(leg, shoe);
      this.group.add(pivot);
    };

    buildLeg(this.leftLegPivot, -0.13);
    buildLeg(this.rightLegPivot, 0.13);

    // Torso & Head
    this.torsoGroup.position.set(0, 0.88, 0);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.19, 0.44, 8, 12),
      coatMat
    );
    torso.position.y = 0.36;
    torso.scale.set(1.1, 1, 0.68);
    torso.castShadow = true;
    this.torsoGroup.add(torso);

    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.34, 0.15),
      shirtMat
    );
    lapel.position.set(0, 0.43, -0.1);
    this.torsoGroup.add(lapel);

    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.015, 12),
      accentMat
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.11, 0.47, -0.145);
    this.torsoGroup.add(badge);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 14),
      skinMat
    );
    head.position.set(0, 0.84, 0);
    head.castShadow = true;
    this.torsoGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      trouserMat
    );
    hair.position.set(0, 0.86, 0.015);
    hair.rotation.x = 0.18;
    this.torsoGroup.add(hair);

    // Arms (pivoting at shoulder Y = 0.58 in torsoGroup)
    const armGeo = new THREE.CapsuleGeometry(0.062, 0.46, 6, 10);
    const handGeo = new THREE.SphereGeometry(0.055, 10, 10);

    const buildArm = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.58, 0);
      const arm = new THREE.Mesh(armGeo, coatMat);
      arm.position.y = -0.27;
      arm.castShadow = true;
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.y = -0.56;
      pivot.add(arm, hand);
      this.torsoGroup.add(pivot);
    };

    buildArm(this.leftArmPivot, -0.27);
    buildArm(this.rightArmPivot, 0.27);

    this.group.add(this.torsoGroup);
  }

  public update(dt: number, speed: number, elapsed: number): boolean {
    let footstepFired = false;

    if (speed > 0.12) {
      const prevSin = Math.sin(this.walkPhase);
      this.walkPhase += dt * Math.min(11, 6.2 + speed * 0.9);
      const curSin = Math.sin(this.walkPhase);
      const swing = curSin * 0.55;

      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.72;
      this.rightArmPivot.rotation.x = swing * 0.72;
      this.torsoGroup.position.y = 0.88 + Math.abs(Math.cos(this.walkPhase)) * 0.032;

      if ((prevSin < 0 && curSin >= 0) || (prevSin > 0 && curSin <= 0)) {
        if (!this.stepTriggered) {
          footstepFired = true;
          this.stepTriggered = true;
        }
      } else {
        this.stepTriggered = false;
      }
    } else {
      // Smooth relax to standing pose with gentle breathing
      const damp = Math.min(1, dt * 10);
      this.leftLegPivot.rotation.x *= 1 - damp;
      this.rightLegPivot.rotation.x *= 1 - damp;
      this.leftArmPivot.rotation.x *= 1 - damp;
      this.rightArmPivot.rotation.x *= 1 - damp;
      this.torsoGroup.position.y = 0.88 + Math.sin(elapsed * 2.1) * 0.009;
      this.stepTriggered = false;
    }

    return footstepFired;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }
}

