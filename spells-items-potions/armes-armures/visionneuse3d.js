/* visionneuse3d.js — visionneuse 3D des 3 armes HD (three.js local, import map relative).
   Module unique de la page armes-armures. Amélioration progressive : sans JavaScript,
   les vidéos, captures et planches restent visibles. Aucune URL externe, aucun eval,
   aucun innerHTML, aucun fetch direct (le chargement GLB passe par GLTFLoader de three/). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const ARMES = [
  { id: 'baton_maree_noire', nom: 'Bâton de la marée noire', glb: './modeles/baton_maree_noire.glb' },
  { id: 'couteau_de_quai', nom: 'Couteau de quai', glb: './modeles/couteau_de_quai.glb' },
  { id: 'orbe_des_marees', nom: 'Orbe des marées', glb: './modeles/orbe_des_marees.glb' }
];
const ANIMS = ['idle', 'cast', 'attack'];
const MSG_WEBGL = "WebGL n'est pas disponible dans ce navigateur : la visionneuse 3D est désactivée. Les vidéos et captures ci-dessous montrent quand même les modèles HD.";
const MSG_GLB = "Le modèle 3D n'a pas pu être chargé. Les vidéos et captures ci-dessous montrent l'arme.";
const MSG_CHARGEMENT = 'Chargement de la visionneuse 3D…';

function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

function init() {
  const canvas = document.getElementById('v3d-canvas');
  const selectArme = document.getElementById('v3d-arme');
  const selectAnim = document.getElementById('v3d-anim');
  const btnLecture = document.getElementById('v3d-lecture');
  const btnPause = document.getElementById('v3d-pause');
  const btnReset = document.getElementById('v3d-reset');
  const etat = document.getElementById('v3d-etat');
  if (!canvas || !selectArme || !selectAnim || !btnLecture || !btnPause || !btnReset || !etat) return;

  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let mouvementReduit = !!(mq && mq.matches);
  let lecture = !mouvementReduit;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let holder = null;
  let mixer = null;
  let actions = {};
  let actionActive = null;
  let modeleCourant = null;
  let armeCourante = ARMES[0];
  let animCourante = 'idle';
  let dernierTemps = 0;

  function majEtat(texte, erreur, enCours) {
    etat.textContent = texte;
    etat.className = 'visionneuse-etat' + (erreur ? ' erreur' : '') + (enCours ? ' en-cours' : '');
    etat.hidden = false;
  }

  function majBoutons() {
    btnLecture.setAttribute('aria-pressed', lecture ? 'true' : 'false');
    btnPause.setAttribute('aria-pressed', lecture ? 'false' : 'true');
  }

  function desactiver() {
    selectArme.disabled = true;
    selectAnim.disabled = true;
    btnLecture.disabled = true;
    btnPause.disabled = true;
    btnReset.disabled = true;
  }

  function positionnerCamera() {
    if (!camera || !controls) return;
    const cible = new THREE.Vector3(0, 0.58, 0);
    camera.position.set(1.85, 1.55, 2.45);
    camera.lookAt(cible);
    controls.target.copy(cible);
    controls.update();
  }

  function appliquerTaille() {
    if (!renderer || !camera) return;
    const l = Math.max(1, Math.round(canvas.clientWidth || 640));
    const h = Math.max(1, Math.round(canvas.clientHeight || 420));
    renderer.setSize(l, h, false);
    camera.aspect = l / h;
    camera.updateProjectionMatrix();
  }

  function creerScene() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1412);

    camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 50);

    scene.add(new THREE.HemisphereLight(0xd6e8ff, 0x1c2a22, 1.05));
    const cle = new THREE.DirectionalLight(0xfff1d0, 2.4);
    cle.position.set(2.6, 4.2, 3.4);
    scene.add(cle);
    const contre = new THREE.DirectionalLight(0x7fb8ff, 1.3);
    contre.position.set(-3.4, 2.2, -2.8);
    scene.add(contre);
    const remplissage = new THREE.DirectionalLight(0xc9a24a, 0.6);
    remplissage.position.set(-1.8, 0.8, 3.2);
    scene.add(remplissage);

    holder = new THREE.Group();
    scene.add(holder);

    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.minDistance = 1.5;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = 1.54;
    controls.enablePan = true;
    controls.autoRotate = false;

    positionnerCamera();
    appliquerTaille();
  }

  function libererModele() {
    if (!modeleCourant) return;
    modeleCourant.traverse(function (o) {
      if (o.isMesh) {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
    if (holder) holder.remove(modeleCourant);
    modeleCourant = null;
    mixer = null;
    actions = {};
    actionActive = null;
  }

  function jouerAnim(nom) {
    if (!mixer || !actions[nom]) return;
    const suivante = actions[nom];
    const fondu = mouvementReduit ? 0 : 0.15;
    if (actionActive && actionActive !== suivante) {
      if (fondu > 0) actionActive.fadeOut(fondu);
      else actionActive.stop();
    }
    suivante.reset();
    if (nom === 'idle') {
      suivante.setLoop(THREE.LoopRepeat, Infinity);
      suivante.clampWhenFinished = false;
    } else {
      suivante.setLoop(THREE.LoopOnce, 1);
      suivante.clampWhenFinished = true;
    }
    if (fondu > 0) suivante.fadeIn(fondu);
    suivante.play();
    actionActive = suivante;
    animCourante = nom;
  }

  function preparerModele(gltf) {
    const modele = gltf.scene;
    modele.traverse(function (o) {
      if (o.isMesh) {
        o.frustumCulled = false;
        if (o.material) o.material.side = THREE.DoubleSide;
      }
    });
    const enveloppe = new THREE.Group();
    enveloppe.add(modele);
    enveloppe.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modele);
    const centre = box.getCenter(new THREE.Vector3());
    const taille = box.getSize(new THREE.Vector3());
    const dim = Math.max(taille.x, taille.y, taille.z) || 1;
    modele.position.set(-centre.x, -centre.y, -centre.z);
    enveloppe.scale.setScalar(1.15 / dim);
    enveloppe.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(enveloppe);
    enveloppe.position.y = -box2.min.y;
    enveloppe.updateMatrixWorld(true);
    holder.add(enveloppe);
    modeleCourant = enveloppe;

    mixer = new THREE.AnimationMixer(modele);
    actions = {};
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    mixer.addEventListener('finished', function () {
      if (animCourante !== 'idle' && actions.idle) {
        selectAnim.value = 'idle';
        jouerAnim('idle');
        majEtat('Modèle chargé : ' + armeCourante.nom + ' — animation idle.', false, false);
      }
    });
    const anim = ANIMS.indexOf(selectAnim.value) !== -1 ? selectAnim.value : 'idle';
    jouerAnim(anim);
  }

  function chargerArme(id) {
    const arme = ARMES.find(function (a) { return a.id === id; }) || ARMES[0];
    armeCourante = arme;
    canvas.setAttribute('aria-label', 'Visionneuse 3D — ' + arme.nom);
    majEtat(MSG_CHARGEMENT, false, true);
    const loader = new GLTFLoader();
    loader.load(
      arme.glb,
      function (gltf) {
        libererModele();
        try {
          preparerModele(gltf);
          majEtat('Modèle chargé : ' + arme.nom + ' — animation ' + animCourante + '.', false, false);
        } catch (e) {
          majEtat(MSG_GLB, true, false);
        }
      },
      undefined,
      function () {
        majEtat(MSG_GLB, true, false);
      }
    );
  }

  function boucle() {
    window.requestAnimationFrame(boucle);
    const maintenant = performance.now();
    const dt = Math.min(0.05, Math.max(0, (maintenant - dernierTemps) / 1000));
    dernierTemps = maintenant;
    if (lecture && mixer) mixer.update(dt);
    if (controls) controls.update();
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  function setLecture(valeur) {
    lecture = !!valeur;
    majBoutons();
  }

  /* Clavier sur le canvas : flèches pour tourner, + et - pour zoomer. */
  function surTouche(ev) {
    if (!camera || !controls) return;
    const cible = controls.target;
    const offset = camera.position.clone().sub(cible);
    const rayon = offset.length();
    const theta = Math.atan2(offset.x, offset.z);
    const phi = Math.acos(Math.max(-1, Math.min(1, offset.y / rayon)));
    let dTheta = 0;
    let dPhi = 0;
    let dRayon = 0;
    if (ev.key === 'ArrowLeft') dTheta = -0.12;
    else if (ev.key === 'ArrowRight') dTheta = 0.12;
    else if (ev.key === 'ArrowUp') dPhi = -0.08;
    else if (ev.key === 'ArrowDown') dPhi = 0.08;
    else if (ev.key === '+' || ev.key === '=') dRayon = -0.25;
    else if (ev.key === '-' || ev.key === '_') dRayon = 0.25;
    else return;
    ev.preventDefault();
    const nouveauRayon = Math.max(controls.minDistance, Math.min(controls.maxDistance, rayon + dRayon));
    const nouveauPhi = Math.max(0.15, Math.min(controls.maxPolarAngle, phi + dPhi));
    const nouveauTheta = theta + dTheta;
    camera.position.set(
      cible.x + nouveauRayon * Math.sin(nouveauPhi) * Math.sin(nouveauTheta),
      cible.y + nouveauRayon * Math.cos(nouveauPhi),
      cible.z + nouveauRayon * Math.sin(nouveauPhi) * Math.cos(nouveauTheta)
    );
    camera.lookAt(cible);
    controls.update();
  }

  majBoutons();
  if (!webglDisponible()) {
    canvas.hidden = true;
    desactiver();
    majEtat(MSG_WEBGL, true, false);
    return;
  }
  try {
    creerScene();
  } catch (e) {
    canvas.hidden = true;
    desactiver();
    majEtat(MSG_WEBGL, true, false);
    return;
  }

  selectArme.addEventListener('change', function () { chargerArme(selectArme.value); });
  selectAnim.addEventListener('change', function () {
    const nom = ANIMS.indexOf(selectAnim.value) !== -1 ? selectAnim.value : 'idle';
    jouerAnim(nom);
    if (modeleCourant) majEtat('Modèle chargé : ' + armeCourante.nom + ' — animation ' + animCourante + '.', false, false);
  });
  btnLecture.addEventListener('click', function () { setLecture(true); });
  btnPause.addEventListener('click', function () { setLecture(false); });
  btnReset.addEventListener('click', function () { positionnerCamera(); });
  canvas.addEventListener('keydown', surTouche);
  window.addEventListener('resize', appliquerTaille);
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', function (ev) {
      mouvementReduit = !!ev.matches;
      if (mouvementReduit) setLecture(false);
    });
  }

  dernierTemps = performance.now();
  boucle();
  chargerArme(selectArme.value || ARMES[0].id);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
