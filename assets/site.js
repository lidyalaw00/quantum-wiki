/* ==========================================================
   Quantum Wiki — shared script
   Builds the sidebar, the "On this page" list and the search,
   handles dark mode, and renders the maths with KaTeX.

   To add a new page: add it to NAV below (and a few lines to
   SEARCH), then give the page <body data-page="its-id">.
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Site map ----------
     n = chapter number shown in the menu, tag = small label.
     The order here is also the reading order used for the
     automatic "Previous / Next" links and breadcrumbs. */
  var NAV = [
    { group: 'Start', items: [
      { id: 'home', t: 'Home', u: 'index.html' },
      { id: 'glossary', t: 'Glossary (word list)', u: 'glossary.html' }
    ]},
    { group: 'Part I · Fundamental concepts', id: 'part1', items: [
      { id: 'part-1', t: 'Overview and review quiz', u: 'part-1.html' },
      { id: 'stern-gerlach', n: '1.1', t: 'The Stern–Gerlach experiment', u: 'stern-gerlach.html' },
      { id: 'polarization', n: '1.2', t: 'Polarised light: an analogy', u: 'polarization.html' },
      { id: 'kets', n: '1.3', t: 'Kets, bras and state space', u: 'kets.html' },
      { id: 'operators', n: '1.4', t: 'Operators and observables', u: 'operators.html' },
      { id: 'eigenkets', n: '1.5', t: 'Eigenkets, bases and matrices', u: 'eigenkets.html' },
      { id: 'projectors', n: '1.5+', t: 'Projectors', u: 'projectors.html', tag: 'deep dive' },
      { id: 'measurement', n: '1.6', t: 'Measurement', u: 'measurement.html' },
      { id: 'spin-half', n: '1.7', t: 'Spin ½ operators', u: 'spin-half.html' },
      { id: 'qubit-projectors', n: '1.7+', t: 'Qubit projectors and the Bloch sphere', u: 'qubit-projectors.html', tag: 'deep dive' },
      { id: 'compatible', n: '1.8', t: 'Compatible and incompatible observables', u: 'compatible.html' },
      { id: 'uncertainty', n: '1.9', t: 'Variance and uncertainty', u: 'uncertainty.html' },
      { id: 'change-of-basis', n: '1.10', t: 'Change of basis', u: 'change-of-basis.html' },
      { id: 'position-momentum', n: '1.11', t: 'Position, momentum and translation', u: 'position-momentum.html' },
      { id: 'wave-functions', n: '1.12', t: 'Wave functions and wave packets', u: 'wave-functions.html' }
    ]},
    { group: 'Part II · Quantum dynamics', id: 'part2', items: [
      { id: 'part-2', t: 'Overview and review quiz', u: 'part-2.html' },
      { id: 'time-evolution', n: '2.1', t: 'Time evolution', u: 'time-evolution.html' },
      { id: 'stationary-states', n: '2.2', t: 'Stationary states and spin precession', u: 'stationary-states.html' },
      { id: 'time-energy', n: '2.3', t: 'Time–energy uncertainty', u: 'time-energy.html' },
      { id: 'heisenberg-picture', n: '2.4', t: 'Schrödinger and Heisenberg pictures', u: 'heisenberg-picture.html' },
      { id: 'harmonic-oscillator', n: '2.5', t: 'The harmonic oscillator', u: 'harmonic-oscillator.html' },
      { id: 'coherent-states', n: '2.6', t: 'Oscillator motion and coherent states', u: 'coherent-states.html' },
      { id: 'wave-equation', n: '2.7', t: 'The wave equation and probability flow', u: 'wave-equation.html' },
      { id: 'aharonov-bohm', n: '2.8', t: 'Gauge freedom and Aharonov–Bohm', u: 'aharonov-bohm.html' }
    ]},
    { group: 'Part III · Angular momentum', id: 'part3', items: [
      { id: 'part-3', t: 'Overview and review quiz', u: 'part-3.html' },
      { id: 'rotations', n: '3.1', t: 'Rotations and angular momentum', u: 'rotations.html' },
      { id: 'spin-rotations', n: '3.2', t: 'Rotating a spin ½', u: 'spin-rotations.html' },
      { id: 'density-operator', n: '3.3', t: 'Mixed states and the density operator', u: 'density-operator.html' }
    ]},
    { group: 'Minigames', id: 'games', items: [
      { id: 'minigames', t: 'All minigames', u: 'minigames.html' },
      { id: 'sg-lab-game', t: 'Stern–Gerlach Lab', u: 'sg-lab-game.html' },
      { id: 'polarizer-game', t: 'Polariser Puzzle', u: 'polarizer-game.html' },
      { id: 'guess-state-game', t: 'Guess the Qubit', u: 'guess-state-game.html' },
      { id: 'commute-game', t: 'Commute or Not?', u: 'commute-game.html' },
      { id: 'bloch-game', t: 'Bloch Sphere Explorer', u: 'bloch-sphere-game.html' },
      { id: 'precession-game', t: 'Spin Pilot', u: 'precession-game.html' },
      { id: 'oscillator-game', t: 'Ladder Climber', u: 'oscillator-game.html' },
      { id: 'circuit-game', t: 'Quantum Circuit Challenge', u: 'circuit-game.html' },
      { id: 'chsh-game', t: 'CHSH Bell Test', u: 'chsh-game.html' },
      { id: 'bb84-game', t: 'BB84 Secret Key Game', u: 'bb84-game.html' }
    ]}
  ];

  /* ---------- Search index ---------- */
  var SEARCH = [
    {"t": "Home", "p": "Page", "u": "index.html", "k": "quantum wiki"},
    {"t": "Glossary (word list)", "p": "Page", "u": "glossary.html", "k": "glossary"},
    {"t": "Overview and review quiz", "p": "Page", "u": "part-1.html", "k": "part i · fundamental concepts"},
    {"t": "The Stern–Gerlach experiment", "p": "Page", "u": "stern-gerlach.html", "k": "the stern–gerlach experiment"},
    {"t": "Polarised light: an analogy", "p": "Page", "u": "polarization.html", "k": "polarised light: an analogy"},
    {"t": "Kets, bras and state space", "p": "Page", "u": "kets.html", "k": "kets, bras and state space"},
    {"t": "Operators and observables", "p": "Page", "u": "operators.html", "k": "operators and observables"},
    {"t": "Eigenkets, bases and matrices", "p": "Page", "u": "eigenkets.html", "k": "eigenkets, bases and matrices"},
    {"t": "Projectors", "p": "Page", "u": "projectors.html", "k": "projectors"},
    {"t": "Measurement", "p": "Page", "u": "measurement.html", "k": "measurement"},
    {"t": "Spin ½ operators", "p": "Page", "u": "spin-half.html", "k": "spin ½ operators"},
    {"t": "Qubit projectors and the Bloch sphere", "p": "Page", "u": "qubit-projectors.html", "k": "qubit projectors and the bloch sphere"},
    {"t": "Compatible and incompatible observables", "p": "Page", "u": "compatible.html", "k": "compatible and incompatible observables"},
    {"t": "Variance and uncertainty", "p": "Page", "u": "uncertainty.html", "k": "variance and uncertainty"},
    {"t": "Change of basis", "p": "Page", "u": "change-of-basis.html", "k": "change of basis"},
    {"t": "Position, momentum and translation", "p": "Page", "u": "position-momentum.html", "k": "position, momentum and translation"},
    {"t": "Wave functions and wave packets", "p": "Page", "u": "wave-functions.html", "k": "wave functions and wave packets"},
    {"t": "Overview and review quiz", "p": "Page", "u": "part-2.html", "k": "part ii · quantum dynamics"},
    {"t": "Time evolution", "p": "Page", "u": "time-evolution.html", "k": "time evolution"},
    {"t": "Stationary states and spin precession", "p": "Page", "u": "stationary-states.html", "k": "stationary states and spin precession"},
    {"t": "Time–energy uncertainty", "p": "Page", "u": "time-energy.html", "k": "time–energy uncertainty"},
    {"t": "Schrödinger and Heisenberg pictures", "p": "Page", "u": "heisenberg-picture.html", "k": "schrödinger and heisenberg pictures"},
    {"t": "The harmonic oscillator", "p": "Page", "u": "harmonic-oscillator.html", "k": "the harmonic oscillator"},
    {"t": "Oscillator motion and coherent states", "p": "Page", "u": "coherent-states.html", "k": "oscillator motion and coherent states"},
    {"t": "The wave equation and probability flow", "p": "Page", "u": "wave-equation.html", "k": "the wave equation and probability flow"},
    {"t": "Gauge freedom and Aharonov–Bohm", "p": "Page", "u": "aharonov-bohm.html", "k": "gauge freedom and aharonov–bohm"},
    {"t": "Overview and review quiz", "p": "Page", "u": "part-3.html", "k": "part iii · angular momentum"},
    {"t": "Rotations and angular momentum", "p": "Page", "u": "rotations.html", "k": "rotations and angular momentum"},
    {"t": "Rotating a spin ½", "p": "Page", "u": "spin-rotations.html", "k": "rotating a spin ½"},
    {"t": "Mixed states and the density operator", "p": "Page", "u": "density-operator.html", "k": "mixed states and the density operator"},
    {"t": "All minigames", "p": "Page", "u": "minigames.html", "k": "minigames"},
    {"t": "Stern–Gerlach Lab", "p": "Page", "u": "sg-lab-game.html", "k": "stern–gerlach lab"},
    {"t": "Polariser Puzzle", "p": "Page", "u": "polarizer-game.html", "k": "polariser puzzle"},
    {"t": "Guess the Qubit", "p": "Page", "u": "guess-state-game.html", "k": "guess the qubit"},
    {"t": "Commute or Not?", "p": "Page", "u": "commute-game.html", "k": "commute or not?"},
    {"t": "Bloch Sphere Explorer", "p": "Page", "u": "bloch-sphere-game.html", "k": "bloch sphere explorer"},
    {"t": "Spin Pilot", "p": "Page", "u": "precession-game.html", "k": "spin pilot"},
    {"t": "Ladder Climber", "p": "Page", "u": "oscillator-game.html", "k": "ladder climber"},
    {"t": "Quantum Circuit Challenge", "p": "Page", "u": "circuit-game.html", "k": "quantum circuit challenge"},
    {"t": "CHSH Bell Test", "p": "Page", "u": "chsh-game.html", "k": "chsh bell test"},
    {"t": "BB84 Secret Key Game", "p": "Page", "u": "bb84-game.html", "k": "bb84 secret key game"},
    {"t": "Stern–Gerlach: where classical physics failed", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#failures", "k": "blackbody ultraviolet catastrophe Planck Rayleigh-Jeans photoelectric specific heat Debye Einstein Dulong-Petit Compton scattering history"},
    {"t": "Stern–Gerlach set-up", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#setup", "k": "oven furnace collimator slits inhomogeneous magnetic field screen silver atoms 1922 Stern Gerlach"},
    {"t": "Why silver: one 5s electron", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#silver", "k": "silver electron configuration 46 closed shells 5s electron spin magnetic moment Bohr magneton g-factor mu = -2 mu_B S/hbar nuclear spin"},
    {"t": "Magnetic moment of a charge going round", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#current-loop", "k": "current loop mu = IA mu = QL/2m gyromagnetic ratio Bohr magneton classical derivation angular momentum"},
    {"t": "Force in an inhomogeneous field", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#force", "k": "interaction energy -mu.B force gradient F_z = mu_z dB_z/dz homogeneous field no deflection precession deflection size"},
    {"t": "Direction of deflection and classical expectation", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#direction", "k": "deflection up down sign gradient negative spin up moment down classical continuous band cos theta uniform hat-box"},
    {"t": "Two spots: space quantisation", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#two-spots", "k": "two spots space quantisation S_z = ±hbar/2 spin half simulator postcard classical vs quantum"},
    {"t": "Sequential Stern–Gerlach experiments", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#sequential", "k": "sequential SG z z x repeatable 50% surprise S_z minus reappears beam blocker hidden labels Monte Carlo Sakurai Fig 1.3"},
    {"t": "What sequential SG teaches", "p": "The Stern–Gerlach experiment", "u": "stern-gerlach.html#lesson", "k": "measurement destroys information incompatible observables S_x S_z polarisation filter analogy x' 45 degree kets"},
    {"t": "Polarised light and filters", "p": "Polarised light: an analogy", "u": "polarization.html#light", "k": "polarisation polarization electric field monochromatic polariser polaroid crossed filters Malus law cos squared intensity"},
    {"t": "The three-filter surprise", "p": "Polarised light: an analogy", "u": "polarization.html#three-filters", "k": "three filters 45 degree x prime filter crossed polarisers quarter 25% information destroyed N steps"},
    {"t": "Filter lab: intensities and single photons", "p": "Polarised light: an analogy", "u": "polarization.html#lab", "k": "polariser chain simulator photon counting probability cos^2 Malus widget"},
    {"t": "Matching SG experiments with filter experiments", "p": "Polarised light: an analogy", "u": "polarization.html#dictionary", "k": "Stern-Gerlach light analogy correspondence dictionary Sz x y polarisation Sx x' y' sequential SG"},
    {"t": "Spin states as vectors: a first guess", "p": "Polarised light: an analogy", "u": "polarization.html#kets", "k": "Dirac ket conjecture S_x superposition equal weight 1/sqrt2 rotated axes global phase"},
    {"t": "Why spin states need complex numbers", "p": "Polarised light: an analogy", "u": "polarization.html#complex", "k": "S_y puzzle circular polarisation complex vector space factor i phase shift real numbers fail"},
    {"t": "Where this leads: the state space H", "p": "Polarised light: an analogy", "u": "polarization.html#next", "k": "complex vector space Hilbert space dimension two spin half degree of freedom"},
    {"t": "Phase space and the classical state (6N dimensions)", "p": "Kets, bras and state space", "u": "kets.html#classical-state", "k": "state phase space classical 6N coarse-grained thermodynamics"},
    {"t": "Dimension of the quantum state space", "p": "Kets, bras and state space", "u": "kets.html#dimension", "k": "dimension Hilbert space mutually exclusive outcomes degree of freedom linearly independent"},
    {"t": "The five axioms of quantum mechanics", "p": "Kets, bras and state space", "u": "kets.html#axioms", "k": "axioms postulates states observables measurement dynamics composite"},
    {"t": "Axiom 1: a state is a ray in a Hilbert space", "p": "Kets, bras and state space", "u": "kets.html#axiom-1", "k": "axiom 1 ray Hilbert space ket null ket superposition complete"},
    {"t": "Axioms of a linear vector space", "p": "Kets, bras and state space", "u": "kets.html#vector-space", "k": "vector space eight rules field identity inverse distributive L2"},
    {"t": "Bras and the dual correspondence", "p": "Kets, bras and state space", "u": "kets.html#bras", "k": "bra dual correspondence complex conjugate conjugate transpose bra space"},
    {"t": "Inner product: positivity, linearity, skew symmetry", "p": "Kets, bras and state space", "u": "kets.html#inner-product", "k": "inner product skew symmetry anti-linear norm positive definite metric bracket"},
    {"t": "Orthogonal kets", "p": "Kets, bras and state space", "u": "kets.html#orthogonality", "k": "orthogonal perfectly distinguishable Sz H V"},
    {"t": "Normalised kets", "p": "Kets, bras and state space", "u": "kets.html#normalising", "k": "normalise normalised ket unit length norm"},
    {"t": "Overall phase versus relative phase", "p": "Kets, bras and state space", "u": "kets.html#phase", "k": "global phase overall phase relative phase ray Bloch angles"},
    {"t": "Axiom #2: observables are self-adjoint operators", "p": "Operators and observables", "u": "operators.html#big-idea", "k": "observable axiom 2 operator measurement postulate"},
    {"t": "Linear operators, equality, null operator", "p": "Operators and observables", "u": "operators.html#linear", "k": "linear operator null operator equal operators identity time reversal anti-linear"},
    {"t": "The adjoint (Hermitian conjugate, dagger)", "p": "Operators and observables", "u": "operators.html#adjoint", "k": "adjoint dagger conjugate transpose hermitian conjugate (X†)† = X"},
    {"t": "Duality: X|ψ⟩ ↔ ⟨ψ|X†", "p": "Operators and observables", "u": "operators.html#bras", "k": "dual correspondence bra operator acts from the right duality rule"},
    {"t": "Self-adjoint vs Hermitian", "p": "Operators and observables", "u": "operators.html#hermitian", "k": "self-adjoint hermitian symmetric domain spin matrices"},
    {"t": "Momentum operator, domains and boundary conditions", "p": "Operators and observables", "u": "operators.html#momentum", "k": "momentum operator -i hbar d/dx integration by parts boundary term periodic domain L2"},
    {"t": "Operator products do not commute", "p": "Operators and observables", "u": "operators.html#products", "k": "operator multiplication noncommutative associative commutator Pauli"},
    {"t": "Adjoint of a product: (XY)† = Y†X†", "p": "Operators and observables", "u": "operators.html#adjoint-product", "k": "adjoint of product reverse order socks and shoes"},
    {"t": "Outer product |β⟩⟨α| and its adjoint", "p": "Operators and observables", "u": "operators.html#outer", "k": "outer product ket bra operator |α⟩⟨β|"},
    {"t": "Associative axiom and matrix elements", "p": "Operators and observables", "u": "operators.html#associative", "k": "associative axiom Dirac outer product acting on ket matrix element ⟨β|X|α⟩"},
    {"t": "Eigenkets, eigenvalues and eigenstates", "p": "Operators and observables", "u": "operators.html#eigen", "k": "eigenket eigenvalue eigenstate kernel determinant S_z S_x"},
    {"t": "Eigenket labels and dimension", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#labels", "k": "eigenket label S_z;+ dimension linearly independent degree of freedom"},
    {"t": "Real eigenvalues and orthogonal eigenkets (proof)", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#self-adjoint", "k": "self-adjoint Hermitian real eigenvalues orthogonal eigenvectors proof eigenvector hunter"},
    {"t": "Orthonormal eigenkets, degeneracy and Gram–Schmidt", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#orthonormal", "k": "orthonormal normalised degenerate degeneracy Gram-Schmidt complete spectral theorem kronecker delta"},
    {"t": "Eigenkets as base kets", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#base-kets", "k": "basis base kets unit vectors Euclidean analogy coordinates"},
    {"t": "Completeness relation (closure)", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#closure", "k": "completeness relation closure identity sum |i><i| expansion coefficients c_i = <i|psi>"},
    {"t": "Norm and projection operator", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#projector", "k": "norm normalisation condition sum |c_i|^2 = 1 projector projection operator Pi_i shadow"},
    {"t": "Heisenberg's matrix mechanics", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#matrix-mechanics", "k": "matrix mechanics Heisenberg operator outer products insert identity"},
    {"t": "Operators as matrices", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#matrices", "k": "matrix representation matrix element X_ij multiplication adjoint conjugate transpose dagger"},
    {"t": "Kets as columns, bras as rows", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#columns", "k": "column vector row vector inner product outer product bra conjugate"},
    {"t": "Spectral decomposition: diagonal in its own eigenbasis", "p": "Eigenkets, bases and matrices", "u": "eigenkets.html#spectral", "k": "spectral decomposition diagonal matrix eigenbasis A = sum lambda Pi"},
    {"t": "Collapse of the state (Dirac)", "p": "Measurement", "u": "measurement.html#collapse", "k": "measurement collapse Dirac eigenstate jump observer"},
    {"t": "Measurement changes the state: Stern–Gerlach and beam splitter", "p": "Measurement", "u": "measurement.html#changes", "k": "Stern-Gerlach polarising beam splitter PBS eigenstate unchanged Malus law"},
    {"t": "Axiom #3: Born's rule and state-update rule", "p": "Measurement", "u": "measurement.html#axiom", "k": "Born rule state update measurement operators postulate probability axiom"},
    {"t": "Measurement operators: positivity and completeness", "p": "Measurement", "u": "measurement.html#instruments", "k": "quantum instrument completeness positive semidefinite sum M dagger M identity weak measurement reset"},
    {"t": "POVMs", "p": "Measurement", "u": "measurement.html#povm", "k": "POVM effect positive operator valued measure unsharp trine unambiguous discrimination pure ensemble frequency"},
    {"t": "Projective measurements", "p": "Measurement", "u": "measurement.html#projective", "k": "projective measurement projection valued measure projector post-measurement state global phase"},
    {"t": "Repeated measurements", "p": "Measurement", "u": "measurement.html#repeated", "k": "repeated measurement repeatability mutually exclusive orthogonal kets"},
    {"t": "Expectation values", "p": "Measurement", "u": "measurement.html#expectation", "k": "expectation value average positive definite metric eigenvalue lambda min max"},
    {"t": "Born-rule lab", "p": "Measurement", "u": "measurement.html#lab", "k": "simulation histogram frequencies Born probabilities running average qubit Bloch"},
    {"t": "Selective measurement (filtration)", "p": "Measurement", "u": "measurement.html#selective", "k": "selective measurement filtration filter Stern-Gerlach blocked beam polariser"},
    {"t": "Sz and the qubit", "p": "Spin ½ operators", "u": "spin-half.html#sz", "k": "spin half Sz eigenkets |0> |1> qubit spectral decomposition completeness matrix"},
    {"t": "Raising and lowering operators S+ S-", "p": "Spin ½ operators", "u": "spin-half.html#ladder", "k": "raising lowering ladder operators S+ S- null ket not Hermitian Sx ± i Sy"},
    {"t": "Deriving the Sx eigenkets from Stern–Gerlach", "p": "Spin ½ operators", "u": "spin-half.html#sx", "k": "Sx eigenstates sequential Stern-Gerlach Born rule relative phase overall phase orthogonality derivation"},
    {"t": "Sy eigenkets and the phases δx, δy", "p": "Spin ½ operators", "u": "spin-half.html#sy", "k": "Sy eigenstates phase delta_x delta_y pi/2 SG x then y experiment"},
    {"t": "Conventions and handedness", "p": "Spin ½ operators", "u": "spin-half.html#conventions", "k": "right-handed left-handed convention complex numbers unavoidable |+> |-> |+i> |-i>"},
    {"t": "Pauli matrices Sx, Sy, Sz", "p": "Spin ½ operators", "u": "spin-half.html#pauli", "k": "Pauli matrices sigma x y z spin matrices outer products S+ = Sx + i Sy proof"},
    {"t": "Spin along any direction n̂", "p": "Spin ½ operators", "u": "spin-half.html#any-direction", "k": "S·n spin direction theta phi eigenkets probabilities Bloch sphere explorer"},
    {"t": "Spin commutation and anticommutation relations", "p": "Spin ½ operators", "u": "spin-half.html#commutators", "k": "commutator anticommutator Levi-Civita epsilon [Sx,Sy] = iħ Sz calculator incompatible"},
    {"t": "Total spin squared S²", "p": "Spin ½ operators", "u": "spin-half.html#s-squared", "k": "S squared 3/4 ħ² identity s(s+1) commutes with components degenerate"},
    {"t": "Compatible and incompatible observables", "p": "Compatible and incompatible observables", "u": "compatible.html#definition", "k": "compatible incompatible commute commutator jointly measurable"},
    {"t": "Compatibility and degeneracy", "p": "Compatible and incompatible observables", "u": "compatible.html#degeneracy", "k": "degenerate eigenvalue n-fold label states S^2"},
    {"t": "Commuting operators share eigenkets (proof)", "p": "Compatible and incompatible observables", "u": "compatible.html#shared-eigenkets", "k": "theorem diagonal matrix common eigenkets proof"},
    {"t": "Simultaneous eigenkets in the degenerate case", "p": "Compatible and incompatible observables", "u": "compatible.html#degenerate-case", "k": "block diagonal simultaneous eigenkets |a,b>"},
    {"t": "Orbital angular momentum |l, m_l>", "p": "Compatible and incompatible observables", "u": "compatible.html#angular-momentum", "k": "L^2 L_z quantum numbers l m degeneracy 2l+1"},
    {"t": "Complete set of commuting observables (CSCO)", "p": "Compatible and incompatible observables", "u": "compatible.html#csco", "k": "maximal commuting set collective index K orthonormality completeness"},
    {"t": "Measuring compatible observables", "p": "Compatible and incompatible observables", "u": "compatible.html#measuring-compatible", "k": "repeated measurement projector rank degenerate subspace"},
    {"t": "Incompatible observables: no common eigenbasis", "p": "Compatible and incompatible observables", "u": "compatible.html#incompatible", "k": "non-commuting no complete set l=0 shared eigenket"},
    {"t": "The A–B–C filter chain", "p": "Compatible and incompatible observables", "u": "compatible.html#filter-chain", "k": "sequential selective measurement conditional probability Sakurai"},
    {"t": "Removing the B filter: interference", "p": "Compatible and incompatible observables", "u": "compatible.html#interference", "k": "interference terms route amplitudes which-path cross terms"},
    {"t": "Filter bench widget (spin 1/2)", "p": "Compatible and incompatible observables", "u": "compatible.html#bench", "k": "interactive filter bench Stern-Gerlach phasor"},
    {"t": "Variance (dispersion) ⟨A²⟩ − ⟨A⟩²", "p": "Variance and uncertainty", "u": "uncertainty.html#variance", "k": "variance dispersion mean square deviation standard deviation deviation operator spread"},
    {"t": "Zero variance means an eigenstate", "p": "Variance and uncertainty", "u": "uncertainty.html#eigenstates", "k": "zero variance eigenstate sharp if and only if"},
    {"t": "Measurement sampler (sample variance)", "p": "Variance and uncertainty", "u": "uncertainty.html#sampling", "k": "sample mean sample variance shots statistics widget"},
    {"t": "Spin ½: sharp and fuzzy", "p": "Variance and uncertainty", "u": "uncertainty.html#spin-example", "k": "spin half Sx Sz variance hbar^2/4 Bloch vector sharp fuzzy"},
    {"t": "Robertson–Schrödinger uncertainty relation", "p": "Variance and uncertainty", "u": "uncertainty.html#relation", "k": "uncertainty relation Robertson Schrödinger commutator anticommutator covariance saturate"},
    {"t": "Uncertainty meter (spin ½)", "p": "Variance and uncertainty", "u": "uncertainty.html#meter", "k": "uncertainty meter widget Bloch sphere bound product of variances"},
    {"t": "Position–momentum uncertainty σxσp ≥ ħ/2", "p": "Variance and uncertainty", "u": "uncertainty.html#position-momentum", "k": "Heisenberg position momentum Gaussian wave packet hbar/2"},
    {"t": "Proof of the uncertainty relation", "p": "Variance and uncertainty", "u": "uncertainty.html#proof", "k": "proof Cauchy-Schwarz Hermitian real anti-Hermitian imaginary equality"},
    {"t": "What the uncertainty relation does and does not say", "p": "Variance and uncertainty", "u": "uncertainty.html#meaning", "k": "meaning misconceptions disturbance single measurement instruments"},
    {"t": "Unitary change of basis U = sum |i'><i|", "p": "Change of basis", "u": "change-of-basis.html#unitary", "k": "unitary operator change of basis representation U dagger inverse"},
    {"t": "Transformation matrix and new ket components", "p": "Change of basis", "u": "change-of-basis.html#components", "k": "transformation matrix U_ij = <i|j'> columns components psi' = U dagger psi"},
    {"t": "Similarity transformation X' = U^dagger X U", "p": "Change of basis", "u": "change-of-basis.html#operators", "k": "similarity transformation operator matrix new basis"},
    {"t": "Trace is basis independent", "p": "Change of basis", "u": "change-of-basis.html#trace", "k": "trace invariance cyclic property Tr(XY)=Tr(YX) outer product determinant"},
    {"t": "Spin 1/2: z-basis to x-basis (Hadamard)", "p": "Change of basis", "u": "change-of-basis.html#spin-example", "k": "Hadamard spin half S_x S_y S_z new basis |+> |->"},
    {"t": "Characteristic equation det(B - lambda I) = 0", "p": "Change of basis", "u": "change-of-basis.html#eigenproblem", "k": "eigenvalue equation matrix form characteristic equation eigenvectors normalisation"},
    {"t": "Diagonalising an observable", "p": "Change of basis", "u": "change-of-basis.html#diagonalise", "k": "diagonalise unitary eigenvectors columns spectral decomposition U dagger B U diagonal"},
    {"t": "Why Hermitian matters: S_+ not diagonalisable", "p": "Change of basis", "u": "change-of-basis.html#self-adjoint", "k": "self-adjoint Hermitian raising operator S_+ non-diagonalisable normal matrix"},
    {"t": "Unitarily equivalent observables", "p": "Change of basis", "u": "change-of-basis.html#equivalent", "k": "unitarily equivalent identical spectra S_z S_x rotation about y"},
    {"t": "Continuous spectrum, eigenvalue vs spectrum", "p": "Position, momentum and translation", "u": "position-momentum.html#continuous", "k": "continuous spectrum plane wave not normalisable eigenvalue spectrum kernel bounded inverse"},
    {"t": "Discrete → continuous dictionary, Dirac delta", "p": "Position, momentum and translation", "u": "position-momentum.html#dictionary", "k": "Dirac delta Kronecker sum integral completeness orthonormality sifting property"},
    {"t": "Position eigenkets and the wave function", "p": "Position, momentum and translation", "u": "position-momentum.html#position-kets", "k": "position eigenket |x> wave function psi(x) = <x|psi> non-denumerable basis"},
    {"t": "Measuring position with a finite detector", "p": "Position, momentum and translation", "u": "position-momentum.html#detector", "k": "detector window resolution click probability |psi(x)|^2 dx projective measurement"},
    {"t": "Position eigenkets in 3D", "p": "Position, momentum and translation", "u": "position-momentum.html#three-d", "k": "3D position eigenket simultaneous eigenket [r_i, r_j] = 0 completeness postulate"},
    {"t": "The translation operator", "p": "Position, momentum and translation", "u": "position-momentum.html#translation", "k": "translation operator spatial displacement unitary psi(x - dx) shift"},
    {"t": "T = I − iK·dr and [x, K] = i", "p": "Position, momentum and translation", "u": "position-momentum.html#commutator", "k": "infinitesimal translation K wave number commutator [x, K_x] = i group properties"},
    {"t": "Momentum generates translations, [x, p] = iħ", "p": "Position, momentum and translation", "u": "position-momentum.html#momentum", "k": "momentum generator translation canonical commutation relation [x,p]=i hbar de Broglie"},
    {"t": "Position–momentum uncertainty Δx Δp ≥ ħ/2", "p": "Position, momentum and translation", "u": "position-momentum.html#uncertainty", "k": "Heisenberg uncertainty relation position momentum variance hbar/2"},
    {"t": "Finite translations and momentum eigenkets", "p": "Position, momentum and translation", "u": "position-momentum.html#finite", "k": "finite translation exponential exp(-i p dx / hbar) [p_x, p_y] = 0 momentum eigenket"},
    {"t": "Canonical commutation relations (CCR)", "p": "Position, momentum and translation", "u": "position-momentum.html#ccr", "k": "CCR canonical commutation relations infinite dimensions trace argument"},
    {"t": "Dirac's rule: Poisson brackets vs commutators", "p": "Position, momentum and translation", "u": "position-momentum.html#dirac", "k": "Poisson bracket Dirac rule 1925 commutator i hbar Jacobi identity anti-self-adjoint"},
    {"t": "Wave function ψ(x) = ⟨x|ψ⟩", "p": "Wave functions and wave packets", "u": "wave-functions.html#position-basis", "k": "wave function probability amplitude density Born rule position representation normalisation overlap inner product"},
    {"t": "Eigenfunctions of an observable", "p": "Wave functions and wave packets", "u": "wave-functions.html#eigenfunctions", "k": "eigenfunction u_i(x) expansion coefficients particle in a box matrix elements"},
    {"t": "Functions of position in the x-basis", "p": "Wave functions and wave packets", "u": "wave-functions.html#functions-of-x", "k": "matrix element x squared f(x) multiply diagonal expectation value"},
    {"t": "Momentum operator −iħ d/dx", "p": "Wave functions and wave packets", "u": "wave-functions.html#momentum-operator", "k": "momentum derivative translation generator Taylor expansion derivation position representation"},
    {"t": "Powers and functions of p", "p": "Wave functions and wave packets", "u": "wave-functions.html#functions-of-p", "k": "p squared p^n kinetic energy differentiate momentum eigenfunction"},
    {"t": "Momentum-space wave function", "p": "Wave functions and wave packets", "u": "wave-functions.html#momentum-space", "k": "momentum representation psi tilde p transformation function"},
    {"t": "Plane wave ⟨x|p⟩ and its normalisation", "p": "Wave functions and wave packets", "u": "wave-functions.html#plane-wave", "k": "plane wave transformation function 1/sqrt(2πħ) delta normalisation de Broglie wavelength box normalisation"},
    {"t": "Fourier transform between x and p", "p": "Wave functions and wave packets", "u": "wave-functions.html#fourier", "k": "Fourier transform wave packet superposition of plane waves build packet"},
    {"t": "Gaussian wave packet and minimum uncertainty", "p": "Wave functions and wave packets", "u": "wave-functions.html#gaussian", "k": "Gaussian wave packet minimum uncertainty Δx Δp = ħ/2 variance d^2/2 normal distribution chirp"},
    {"t": "Wave functions in three dimensions", "p": "Wave functions and wave packets", "u": "wave-functions.html#three-d", "k": "3D delta function gradient −iħ∇ (2πħ)^{-3/2} 3D Fourier transform wavefronts"},
    {"t": "Time-evolution operator", "p": "Time evolution", "u": "time-evolution.html#operator", "k": "time evolution operator U(t,t0) postulate linear no-cloning theorem closed system time parameter"},
    {"t": "Unitarity, composition and continuity of U", "p": "Time evolution", "u": "time-evolution.html#properties", "k": "unitary probability conservation norm composition group property U(t2,t0)=U(t2,t1)U(t1,t0) inverse continuity"},
    {"t": "Hamiltonian as generator of time evolution", "p": "Time evolution", "u": "time-evolution.html#generator", "k": "infinitesimal time evolution 1 - iH dt/hbar generator Omega Hermitian Planck-Einstein E = hbar omega translation analogy"},
    {"t": "Schrödinger equation for the time-evolution operator", "p": "Time evolution", "u": "time-evolution.html#schrodinger-u", "k": "Schrodinger equation i hbar dU/dt = H U fundamental equation quantum dynamics Newton analogue"},
    {"t": "Schrödinger equation for state kets", "p": "Time evolution", "u": "time-evolution.html#schrodinger-ket", "k": "Schrodinger equation ket wave function position representation formal solutions three cases"},
    {"t": "Constant Hamiltonian: U = exp(-iHt/ħ)", "p": "Time evolution", "u": "time-evolution.html#case-1", "k": "time-independent Hamiltonian exponential operator compound interest power series spin in constant magnetic field precession"},
    {"t": "Energy eigenkets and the spectral form of U", "p": "Time evolution", "u": "time-evolution.html#energy-eigenkets", "k": "energy eigenkets spectral decomposition phase factors e^{-iEt/hbar} stationary state relative phase two-level system"},
    {"t": "Commuting H(t): exponential of the integral", "p": "Time evolution", "u": "time-evolution.html#case-2", "k": "time-dependent Hamiltonian commuting fixed direction varying field accumulated phase ramp"},
    {"t": "Dyson series", "p": "Time evolution", "u": "time-evolution.html#dyson", "k": "Dyson series non-commuting Hamiltonian time ordering time-ordered exponential order matters perturbation"},
    {"t": "Three cases of time evolution at a glance", "p": "Time evolution", "u": "time-evolution.html#overview", "k": "summary table constant commuting non-commuting Hamiltonian Dyson logical chain"},
    {"t": "Evolving expansion coefficients", "p": "Stationary states and spin precession", "u": "stationary-states.html#coefficients", "k": "c_i(t) = c_i(0) exp(-iE_i t/hbar), modulus unchanged, spectral form of U, energy eigenkets, initial value problem"},
    {"t": "Stationary vs nonstationary states", "p": "Stationary states and spin precession", "u": "stationary-states.html#stationary", "k": "stationary state 定態, nonstationary state 非定態, energy eigenket, expectation value constant, superposition"},
    {"t": "Phasor clock widget", "p": "Stationary states and spin precession", "u": "stationary-states.html#phasor-clock", "k": "interactive, phase arrows, complex plane, three levels, beats, degenerate"},
    {"t": "Spin ½ in a constant magnetic field", "p": "Stationary states and spin precession", "u": "stationary-states.html#spin-field", "k": "H = omega S_z, omega = eB/m_e, magnetic moment, -mu.B, energy splitting, Zeeman, Larmor frequency"},
    {"t": "Spin evolution in a field along z", "p": "Stationary states and spin precession", "u": "stationary-states.html#spin-evolution", "k": "U = diag(e^{-i omega t/2}, e^{i omega t/2}), c0, c1, spin up stationary, |S_x;+>"},
    {"t": "Spin precession", "p": "Stationary states and spin precession", "u": "stationary-states.html#precession", "k": "<S_x> = hbar/2 cos omega t, <S_y> = hbar/2 sin omega t, <S_z> = 0, cos^2(omega t/2), sin^2, precess 進動, cone"},
    {"t": "Spin precession lab", "p": "Stationary states and spin precession", "u": "stationary-states.html#precession-lab", "k": "interactive Bloch sphere, tilted field, period, GHz, picoseconds"},
    {"t": "Period 2π/ω vs 4π/ω", "p": "Stationary states and spin precession", "u": "stationary-states.html#two-periods", "k": "minus sign after 2 pi, ket period 4 pi over omega, spinor sign, neutron interferometry, correlation amplitude"},
    {"t": "Catch the flip challenge", "p": "Stationary states and spin precession", "u": "stationary-states.html#catch-flip", "k": "game, timing, measure S_x, pi over omega"},
    {"t": "Correlation amplitude C(t)", "p": "Time–energy uncertainty", "u": "time-energy.html#correlation", "k": "correlation amplitude overlap survival probability C(t) stationary state superposition phasors"},
    {"t": "Dephasing and ΔE Δt ≈ ħ", "p": "Time–energy uncertainty", "u": "time-energy.html#dephasing", "k": "dephasing cancellation energy spread quasi-continuous spectrum Gaussian Fourier transform line width revival"},
    {"t": "Correlation amplitude explorer", "p": "Time–energy uncertainty", "u": "time-energy.html#explorer", "k": "interactive widget correlation amplitude two levels ladder Gaussian slide model survival probability"},
    {"t": "How fast an average changes", "p": "Time–energy uncertainty", "u": "time-energy.html#rate", "k": "d<A>/dt commutator with H expectation value time derivative constant of motion"},
    {"t": "Mandelstam–Tamm relation", "p": "Time–energy uncertainty", "u": "time-energy.html#mandelstam-tamm", "k": "Mandelstam Tamm time energy uncertainty relation Robertson characteristic time sigma_H"},
    {"t": "Mandelstam–Tamm checker", "p": "Time–energy uncertainty", "u": "time-energy.html#checker", "k": "interactive spin precession Mandelstam Tamm saturated ratio Bloch sphere S_x"},
    {"t": "Quantum speed limit", "p": "Time–energy uncertainty", "u": "time-energy.html#speed-limit", "k": "quantum speed limit orthogonalization time h/4sigma_H pi hbar/2 sigma Margolus Levitin"},
    {"t": "Beat the speed limit challenge", "p": "Time–energy uncertainty", "u": "time-energy.html#race", "k": "game challenge speed limit missions orthogonal state energy levels weights"},
    {"t": "Why time is not an operator", "p": "Time–energy uncertainty", "u": "time-energy.html#not-operator", "k": "time operator parameter Pauli argument ground state common mistakes"},
    {"t": "Unitary regrouping: move the state or the operator", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#unitary", "k": "unitary inner product regroup U dagger X U approach 1 approach 2 translation"},
    {"t": "Schrödinger vs Heisenberg picture", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#pictures", "k": "Schrodinger picture Heisenberg picture frozen state A(H)(t) = U† A U expectation values agree"},
    {"t": "Heisenberg equation of motion", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#eom", "k": "dA/dt = (1/i hbar)[A,H] Poisson bracket Dirac rule constant of the motion spin precession"},
    {"t": "Building the quantum Hamiltonian", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#hamiltonian", "k": "classical Hamiltonian recipe ordering xp symmetrise self-adjoint [r_i,F(p)] = i hbar dF/dp"},
    {"t": "Free particle in the Heisenberg picture", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#free-particle", "k": "free particle x(t) = x(0) + p(0)t/m momentum constant uniform motion phase-space shear"},
    {"t": "Free wave packets spread", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#spreading", "k": "[x(t),x(0)] = -i hbar t/m spreading Gaussian width uncertainty spreading time tau"},
    {"t": "Ehrenfest's theorem", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#ehrenfest", "k": "Ehrenfest theorem Newton second law m d2<x>/dt2 = -<grad V> average force"},
    {"t": "When is Ehrenfest motion classical?", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#ehrenfest-validity", "k": "<V'(x)> not V'(<x>) quadratic potential harmonic exact narrow packet classical limit"},
    {"t": "Base kets move backwards: wrong-sign Schrödinger equation", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#base-kets", "k": "base kets eigenkets U† |i> wrong-sign Schrodinger equation expansion coefficients same"},
    {"t": "Transition amplitudes", "p": "Schrödinger and Heisenberg pictures", "u": "heisenberg-picture.html#transition", "k": "transition amplitude <i|U(t,0)|lambda> probability spin flip Rabi picture independent"},
    {"t": "Harmonic oscillator Hamiltonian", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#why", "k": "SHO simple harmonic oscillator Hamiltonian spring potential well parabola omega sqrt(k/m)"},
    {"t": "Energy floor of the oscillator", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#floor", "k": "lower bound completing the square O dagger O zero-point energy hbar omega/2 trial Gaussian"},
    {"t": "Creation, annihilation and number operators", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#ladder-ops", "k": "a a dagger ladder operators [a,a†]=1 number operator N H = ħω(N+1/2) x p in terms of a"},
    {"t": "Climbing the energy ladder", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#ladder", "k": "raising lowering a|n> = sqrt(n)|n-1> sqrt(n+1) [N,a] = -a eigenkets |n>"},
    {"t": "Why n is a whole number", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#integers", "k": "integer eigenvalues spectrum E_n = (n+1/2)ħω repeated lowering null ket"},
    {"t": "Ground state and building |n⟩", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#ground-state", "k": "ground state a|0>=0 zero-point energy |n> = (a†)^n/sqrt(n!) |0>"},
    {"t": "Matrices of a, a†, x, p", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#matrices", "k": "matrix representation matrix elements truncation equally spaced spectrum x p not diagonal"},
    {"t": "Spreads and uncertainty in |n⟩", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#spreads", "k": "<x^2> <p^2> variance uncertainty product hbar^2(n+1/2)^2 minimum uncertainty"},
    {"t": "Ground-state Gaussian", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#gaussian", "k": "ground state wave function Gaussian x0 = sqrt(hbar/m omega) differential equation turning points"},
    {"t": "Hermite wave functions", "p": "The harmonic oscillator", "u": "harmonic-oscillator.html#excited", "k": "excited states Hermite polynomials psi_n nodes parity a† differential operator"},
    {"t": "Heisenberg equations for the oscillator", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#heisenberg-eqs", "k": "Heisenberg equation of motion harmonic oscillator dx/dt = p/m dp/dt Hooke ladder operators uncoupled da/dt = -i omega a"},
    {"t": "Oscillating operators a(t), N(t), x(t), p(t)", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#operator-motion", "k": "a(t)=a(0)e^{-iωt} number operator conserved x(t) cos sin p(t) Heisenberg picture oscillator"},
    {"t": "Baker–Hausdorff lemma", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#baker-hausdorff", "k": "Baker Hausdorff lemma nested commutators unitary sandwich series cosine sine x(t)"},
    {"t": "Do the averages oscillate?", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#averages", "k": "stationary state expectation value <x(t)> zero superposition neighbouring levels |0>+|1> |0>+|2> breathing"},
    {"t": "The coherent state", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#coherent", "k": "coherent state eigenstate of annihilation operator a|α>=α|α> expansion e^{-|α|^2/2} α^n/sqrt(n!) Glauber Schrödinger laser"},
    {"t": "Displacement operator and BCH formula", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#displacement", "k": "displacement operator D(α) Baker Campbell Hausdorff BCH c-number translation operator phase space"},
    {"t": "Poisson distribution of quanta", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#counting", "k": "mean photon number |α|^2 Poisson distribution variance equals mean photon counting"},
    {"t": "Time evolution of a coherent state", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#evolution", "k": "coherent state evolution α e^{-iωt} global phase zero-point energy <x> Re α <p> Im α classical orbit"},
    {"t": "Coherent states have minimum uncertainty", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#min-uncertainty", "k": "minimum uncertainty Δx Δp = ħ/2 quadratures X P variance 1/4 normal ordering"},
    {"t": "The phase-space ball", "p": "Oscillator motion and coherent states", "u": "coherent-states.html#phase-space", "k": "phase space ball radius 1/2 clockwise rotation number state ring coherent-state lab"},
    {"t": "Deriving the Schrödinger wave equation", "p": "The wave equation and probability flow", "u": "wave-equation.html#ket-to-wave", "k": "time-dependent Schrödinger equation position representation wave mechanics momentum -iħ∇ local potential Laplacian"},
    {"t": "Time-independent Schrödinger equation", "p": "The wave equation and probability flow", "u": "wave-equation.html#stationary", "k": "energy eigenfunction stationary state boundary conditions quantisation shooting method infinite well"},
    {"t": "Wave function vs probability density", "p": "The wave equation and probability flow", "u": "wave-equation.html#density", "k": "probability density rho |psi|^2 Born rule expansion coefficient position basis normalisation"},
    {"t": "Continuity equation and probability flux", "p": "The wave equation and probability flow", "u": "wave-equation.html#continuity", "k": "continuity equation probability current flux j Im(psi* grad psi) conservation real potential absorption"},
    {"t": "Flux of plane waves", "p": "The wave equation and probability flow", "u": "wave-equation.html#flux-examples", "k": "plane wave flux A e^ikx + B e^-ikx standing wave reflection real wave function zero flux"},
    {"t": "Polar form of the wave function", "p": "The wave equation and probability flow", "u": "wave-equation.html#polar", "k": "polar decomposition Madelung phase S j = rho grad S / m global phase"},
    {"t": "Bohmian mechanics", "p": "The wave equation and probability flow", "u": "wave-equation.html#bohm", "k": "Bohm de Broglie pilot wave guiding equation trajectories double slit wavefronts constant phase"},
    {"t": "Classical limit: Hamilton–Jacobi", "p": "The wave equation and probability flow", "u": "wave-equation.html#classical-limit", "k": "classical limit hbar to 0 Hamilton-Jacobi equation Hamilton principal function quantum potential"},
    {"t": "Shifting the zero of the potential", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#zero-point", "k": "zero point potential constant V0 overall phase e^{-iV0 t/hbar} time evolution"},
    {"t": "Gauge transformations", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#gauge", "k": "gauge transformation global phase stationary states E to E+V0 expectation values unchanged"},
    {"t": "Gauge freedom of φ and A", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#em-gauge", "k": "scalar potential vector potential Lambda gauge function wave function phase SI Gaussian units"},
    {"t": "Time-dependent potential phase", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#time-dependent", "k": "time-dependent offset V0(t) phase integral"},
    {"t": "Global vs relative phase", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#relative-phase", "k": "relative phase interference intensity cos squared phasor"},
    {"t": "Scalar Aharonov–Bohm effect", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#cages", "k": "Faraday cage metal tubes electric AB effect potential difference phase difference no force"},
    {"t": "Magnetic Aharonov–Bohm effect", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#magnetic", "k": "solenoid vector potential flux quantum h/e Stokes loop integral fringe shift"},
    {"t": "Aharonov–Bohm experiments", "p": "Gauge freedom and Aharonov–Bohm", "u": "aharonov-bohm.html#experiments", "k": "Chambers Tonomura 1986 1998 history"},
    {"t": "Rotations: does the order matter?", "p": "Rotations and angular momentum", "u": "rotations.html#order", "k": "rotation order commute same axis different axes book Sakurai figure 3.1 non-commuting"},
    {"t": "Rotation matrices R_z(phi)", "p": "Rotations and angular momentum", "u": "rotations.html#matrices", "k": "orthogonal matrix R^T R = 1 rotation matrix Rz Rx Ry determinant SO(3) cyclic permutation length preserved"},
    {"t": "Infinitesimal rotations", "p": "Rotations and angular momentum", "u": "rotations.html#infinitesimal", "k": "small angle epsilon second order cos 1 - eps^2/2 Taylor Euler formula infinitesimal rotation matrix"},
    {"t": "Commutator of small rotations", "p": "Rotations and angular momentum", "u": "rotations.html#commutator", "k": "Rx(eps) Ry(eps) - Ry(eps) Rx(eps) = Rz(eps^2) - 1 commutator second order first order commute"},
    {"t": "Rotation operators D(R)", "p": "Rotations and angular momentum", "u": "rotations.html#operators", "k": "rotation operator D(R) ket rotated state Hilbert space dimension"},
    {"t": "Generators and angular momentum", "p": "Rotations and angular momentum", "u": "rotations.html#generators", "k": "generator angular momentum J definition translation momentum time evolution Hamiltonian group unitary infinitesimal"},
    {"t": "Finite rotations exp(-iJ·n phi/hbar)", "p": "Rotations and angular momentum", "u": "rotations.html#finite", "k": "finite rotation exponential limit N small steps exp(-i J n phi / hbar)"},
    {"t": "Angular momentum commutation relations", "p": "Rotations and angular momentum", "u": "rotations.html#fcr", "k": "[Ji, Jj] = i hbar epsilon_ijk Jk fundamental commutation relations Levi-Civita derivation representation"},
    {"t": "Non-Abelian groups, SO(3), T(3), L = x × p", "p": "Rotations and angular momentum", "u": "rotations.html#groups", "k": "non-Abelian Abelian SO(3) O(3) SU(2) T(3) translation group orbital angular momentum L = x cross p spin"},
    {"t": "Orient the book game", "p": "Rotations and angular momentum", "u": "rotations.html#game", "k": "game quarter turns orientation puzzle rotation order"},
    {"t": "Rotation operator for spin ½", "p": "Rotating a spin ½", "u": "spin-rotations.html#spin-generator", "k": "rotation operator D(n,phi) exp(-i S.n phi/hbar) spin angular momentum generator commutation relations"},
    {"t": "Baker–Hausdorff lemma and rotating ⟨S_x⟩", "p": "Rotating a spin ½", "u": "spin-rotations.html#rotate-z", "k": "Baker-Hausdorff lemma nested commutators transformed operator expectation value Sx cos phi - Sy sin phi D_z"},
    {"t": "Spin expectation values rotate like a vector", "p": "Rotating a spin ½", "u": "spin-rotations.html#like-a-vector", "k": "classical rotation matrix R_z(phi) active rotation counterclockwise Bloch vector"},
    {"t": "Spin precession as a rotation", "p": "Rotating a spin ½", "u": "spin-rotations.html#precession", "k": "spin precession magnetic field U(t,0)=D_z(omega t) Larmor omega = |e|B/m_e electron 28 GHz"},
    {"t": "Pauli matrices and spinors", "p": "Rotating a spin ½", "u": "spin-rotations.html#pauli", "k": "Pauli matrices sigma_x sigma_y sigma_z two-component spinor S_k = hbar/2 sigma_k"},
    {"t": "Pauli matrix identities", "p": "Rotating a spin ½", "u": "spin-rotations.html#pauli-props", "k": "anticommutator commutator sigma_i sigma_j = delta + i epsilon sigma_k (a.sigma)(b.sigma) dot cross product trace determinant"},
    {"t": "Spin-½ rotation matrix", "p": "Rotating a spin ½", "u": "spin-rotations.html#rotation-matrix", "k": "exp(-i sigma.n phi/2) = cos(phi/2) I - i sin(phi/2) n.sigma half angle SU(2) D_x D_y D_z"},
    {"t": "2π rotation gives −1 (spinor sign)", "p": "Rotating a spin ½", "u": "spin-rotations.html#spinor-sign", "k": "spinor 2pi minus sign 4pi 720 degrees neutron interferometry double cover SU(2) SO(3)"},
    {"t": "Eigenspinor along any direction", "p": "Rotating a spin ½", "u": "spin-rotations.html#eigenspinor", "k": "eigenspinor sigma.n chi = chi polar angle beta azimuth alpha cos(beta/2) sin(beta/2) spin up along n"},
    {"t": "Why one ket cannot describe an unpolarised beam", "p": "Mixed states and the density operator", "u": "density-operator.html#big-idea", "k": "oven beam random spins ket direction c0/c1 cot theta/2 probability weight fractional population"},
    {"t": "Polarised vs unpolarised beams; mixture vs superposition", "p": "Mixed states and the density operator", "u": "density-operator.html#pure-vs-mixed", "k": "pure ensemble completely random incoherent mixture superposition relative phase polarised unpolarised"},
    {"t": "Mixed ensembles and partially polarised beams", "p": "Mixed states and the density operator", "u": "density-operator.html#mixed", "k": "mixed ensemble weights w_i partially polarized non-orthogonal kets von Neumann 1927 30/50/20"},
    {"t": "Ensemble average [A]", "p": "Mixed states and the density operator", "u": "density-operator.html#ensemble-average", "k": "ensemble average expectation value weights two layers probability completeness relation"},
    {"t": "Density operator and density matrix, [A] = tr(ρA)", "p": "Mixed states and the density operator", "u": "density-operator.html#density-operator", "k": "density operator density matrix rho trace tr(rho A) coherences off-diagonal"},
    {"t": "Properties of density operators", "p": "Mixed states and the density operator", "u": "density-operator.html#properties", "k": "Hermitian positive semidefinite unit trace 3 real parameters spin 1/2 non-unique decomposition"},
    {"t": "Purity tr(ρ²): pure or mixed state", "p": "Mixed states and the density operator", "u": "density-operator.html#purity", "k": "purity tr rho squared pure state mixed state rank-one projector eigenvalues 1/d"},
    {"t": "Bloch ball for spin ½ density matrices", "p": "Mixed states and the density operator", "u": "density-operator.html#bloch-ball", "k": "Bloch ball Bloch vector r sigma |r| <= 1 mixed states inside sphere"},
    {"t": "Ensemble mixer widget", "p": "Mixed states and the density operator", "u": "density-operator.html#mixer", "k": "ensemble mixer interactive same rho different recipes Bloch ball challenges"},
    {"t": "Stern–Gerlach Lab: play the game", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#play", "k": "stern gerlach game minigame magnets beams blocker fire atoms monte carlo stars levels spin half"},
    {"t": "Stern–Gerlach Lab levels", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#levels", "k": "levels spin up only 50/50 revival one eighth zeno ladder make it vanish predict the fraction free lab solutions"},
    {"t": "How one SG magnet works: P = cos²(Θ/2)", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#device", "k": "SG magnet measurement eigenstate born rule cos^2(theta/2) sin^2 probability spin direction oven unpolarised mixed state"},
    {"t": "Experiments (a), (b), (c) and the revival of S_z−", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#classic", "k": "sequential stern gerlach Sz Sx revival hidden label incompatible observables Sakurai fig 1.3"},
    {"t": "A–B–C chain and interference", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#abc-chain", "k": "A B C chain selective measurement remove middle magnet amplitudes add interference terms completeness commute"},
    {"t": "Many small steps (Zeno ladder)", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#small-steps", "k": "quantum zeno effect small steps cos^2N tilted magnets turn spin up into spin down"},
    {"t": "Counts versus probabilities", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#counts", "k": "single atom random counts fraction statistical spread sqrt p(1-p)/n monte carlo"},
    {"t": "Stern–Gerlach Lab quiz", "p": "Stern–Gerlach Lab", "u": "sg-lab-game.html#quiz", "k": "quiz stern gerlach born probabilities experiment c interference zeno"},
    {"t": "Polariser Puzzle: play the game", "p": "Polariser Puzzle", "u": "polarizer-game.html#play", "k": "polariser game polarizer puzzle filters crossed levels stars photons minigame"},
    {"t": "Polariser Puzzle levels and solutions", "p": "Polariser Puzzle", "u": "polarizer-game.html#levels", "k": "levels solutions mystery filter speed round target percentage hint"},
    {"t": "Malus's law for single photons", "p": "Polariser Puzzle", "u": "polarizer-game.html#malus", "k": "Malus law cos squared pass probability polarisation filter unpolarised half Born rule"},
    {"t": "Crossed polarisers and the 45° filter", "p": "Polariser Puzzle", "u": "polarizer-game.html#crossed", "k": "crossed polarisers no light three filter experiment 45 degrees 25 percent x' filter information erased"},
    {"t": "N filters: cos^{2N}(π/2N) → 1", "p": "Polariser Puzzle", "u": "polarizer-game.html#many-filters", "k": "many filters equal steps cos^2N pi/2N limit 100 percent staircase Jensen"},
    {"t": "One photon at a time", "p": "Polariser Puzzle", "u": "polarizer-game.html#photons", "k": "single photon random pass probability fraction statistics hidden filter tomography"},
    {"t": "Polarisation and spin ½ (angle χ ↔ 2χ)", "p": "Polariser Puzzle", "u": "polarizer-game.html#spin", "k": "spin half analogy Stern-Gerlach Bloch angle 2chi S_x S_z polarisation qubit"},
    {"t": "Guess the Qubit: play the tomography game", "p": "Guess the Qubit", "u": "guess-state-game.html#play", "k": "tomography game hidden qubit measure X Y Z copies guess Bloch sphere stars minigame"},
    {"t": "Levels and scoring", "p": "Guess the Qubit", "u": "guess-state-game.html#levels", "k": "levels copies budget star targets fidelity points score"},
    {"t": "Why one copy cannot reveal an unknown state", "p": "Guess the Qubit", "u": "guess-state-game.html#one-copy", "k": "single copy unknown state collapse pure ensemble no-cloning relative frequency"},
    {"t": "Born's rule for X, Y and Z", "p": "Guess the Qubit", "u": "guess-state-game.html#born", "k": "Born rule probability (1 + r_k)/2 POVM projective measurement Pauli eigenstates"},
    {"t": "Expectation values are the Bloch vector", "p": "Guess the Qubit", "u": "guess-state-game.html#averages", "k": "expectation value sigma_x sigma_y sigma_z Bloch vector sample mean eigenvalue average"},
    {"t": "The 1/√N error and the variance of a qubit", "p": "Guess the Qubit", "u": "guess-state-game.html#error-bars", "k": "variance 1 - r^2 standard error 1/sqrt N error bars square-root law uncertainty relation"},
    {"t": "Rebuilding the state from three averages", "p": "Guess the Qubit", "u": "guess-state-game.html#rebuild", "k": "state reconstruction density matrix three parameters normalise Bloch vector theta phi"},
    {"t": "Fidelity: how the score works", "p": "Guess the Qubit", "u": "guess-state-game.html#fidelity", "k": "fidelity (1 + r.g)/2 cos^2 half angle overlap 1.2/N"},
    {"t": "Bonus: tomography of a mixed state", "p": "Guess the Qubit", "u": "guess-state-game.html#mixed", "k": "mixed state density operator ensemble average purity Tr rho^2 Uhlmann fidelity non-unique decomposition Bloch ball"},
    {"t": "Commute or Not? card game", "p": "Commute or Not?", "u": "commute-game.html#play", "k": "commutator game minigame commute cards quick round value round streak"},
    {"t": "How the commutator game works", "p": "Commute or Not?", "u": "commute-game.html#rules", "k": "rules stars modes learn quick value expert keyboard swipe"},
    {"t": "What a commutator measures", "p": "Commute or Not?", "u": "commute-game.html#commutator", "k": "commutator anticommutator product rule Jacobi anti-Hermitian calculator"},
    {"t": "Spin and angular momentum commutators", "p": "Commute or Not?", "u": "commute-game.html#spin", "k": "[Sx,Sy]=iħSz Levi-Civita Pauli anticommutator S² ladder S+ S- J² Jz L_z rotations"},
    {"t": "Position and momentum commutators", "p": "Commute or Not?", "u": "commute-game.html#canonical", "k": "[x,p]=iħ canonical commutation translation [x²,p] [x,p²] free particle Poisson bracket uncertainty"},
    {"t": "Oscillator ladder commutators", "p": "Commute or Not?", "u": "commute-game.html#ladder", "k": "[a,a†]=1 [N,a]=-a [N,a†]=a† number operator harmonic oscillator"},
    {"t": "Compatible observables and commuting operators", "p": "Commute or Not?", "u": "commute-game.html#compatible", "k": "compatible incompatible simultaneous eigenkets complete set of commuting observables projectors commute"},
    {"t": "Full list of commutator cards", "p": "Commute or Not?", "u": "commute-game.html#deck", "k": "deck all cards commutator values table"},
    {"t": "Commutator quiz", "p": "Commute or Not?", "u": "commute-game.html#quiz", "k": "quiz commutators compatible observables ladder Pauli"},
    {"t": "Spin Pilot: play the game", "p": "Spin Pilot", "u": "precession-game.html#play", "k": "minigame spin pilot bloch sphere magnetic field pulse steer spin target levels stars"},
    {"t": "Spin Pilot: how to play", "p": "Spin Pilot", "u": "precession-game.html#how", "k": "controls keyboard levels stars score par pi pulse echo live steering bonus 4pi"},
    {"t": "Larmor precession", "p": "Spin Pilot", "u": "precession-game.html#larmor", "k": "larmor precession spin in magnetic field H = omega S_z eB/m_e cos omega t sin omega t stationary state correlation amplitude"},
    {"t": "Every pulse is a rotation", "p": "Spin Pilot", "u": "precession-game.html#rotations", "k": "rotation operator exp(-i S.n phi/hbar) generator angular momentum pauli matrices cos(phi/2) sin(phi/2) SU(2) Baker-Hausdorff"},
    {"t": "Scoring by fidelity", "p": "Spin Pilot", "u": "precession-game.html#fidelity", "k": "fidelity overlap |<chi|psi>|^2 bloch vectors (1+a.r)/2 global phase"},
    {"t": "Spin echo", "p": "Spin Pilot", "u": "precession-game.html#echo", "k": "spin echo Hahn dephasing refocus pi pulse MRI"},
    {"t": "The 4π spinor sign", "p": "Spin Pilot", "u": "precession-game.html#four-pi", "k": "4pi 720 degrees spinor minus sign 2pi rotation neutron interferometer double cover SU(2) SO(3)"},
    {"t": "Spin Pilot quiz", "p": "Spin Pilot", "u": "precession-game.html#quiz", "k": "quiz precession pi pulse rotation matrix fidelity spin echo 360 rotation"},
    {"t": "Ladder Climber: play the game", "p": "Ladder Climber", "u": "oscillator-game.html#play", "k": "minigame harmonic oscillator ladder puzzle creation annihilation number operator cards stars levels"},
    {"t": "Ladder Climber: how to play", "p": "Ladder Climber", "u": "oscillator-game.html#how", "k": "rules cards a dagger a N X stars null ket game over free play keyboard"},
    {"t": "Energy ladder E_n = ħω(n+½)", "p": "Ladder Climber", "u": "oscillator-game.html#ladder", "k": "harmonic oscillator hamiltonian number operator energy levels zero-point energy equally spaced"},
    {"t": "Where the √n factors come from", "p": "Ladder Climber", "u": "oscillator-game.html#cards", "k": "a|n> = sqrt n |n-1> a dagger sqrt(n+1) ladder operators commutator N a"},
    {"t": "Why a|0⟩ = 0", "p": "Ladder Climber", "u": "oscillator-game.html#floor", "k": "ground state null ket whole number n (a dagger)^n/sqrt(n!) building states"},
    {"t": "Discovering [a, a†] = 1", "p": "Ladder Climber", "u": "oscillator-game.html#order", "k": "commutator order matters a a dagger minus a dagger a identity N+1"},
    {"t": "Position card and ⟨m|x|n⟩ selection rule", "p": "Ladder Climber", "u": "oscillator-game.html#position", "k": "x = sqrt(hbar/2m omega)(a + a dagger) superposition matrix elements selection rule zero or not matrices"},
    {"t": "Oscillator wave functions in the game", "p": "Ladder Climber", "u": "oscillator-game.html#waves", "k": "gaussian ground state hermite polynomials nodes parity turning points psi_n"},
    {"t": "Quantum Circuit Challenge: play", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#play", "k": "quantum circuit game QNFI NCKU minigame gates qubits"},
    {"t": "How to play the circuit game", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#how", "k": "controls measure 100 shots undo reset new challenge show solution select qubit"},
    {"t": "Quantum gates cheat sheet", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#gates", "k": "X H Z S T dagger Hadamard phase gate matrix Bloch sphere rotation"},
    {"t": "Computational-basis measurement and shots", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#measure", "k": "Born rule shots counts probability measurement statistics"},
    {"t": "Fidelity of quantum states", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#fidelity", "k": "fidelity overlap global phase target state"},
    {"t": "Worked examples: H, HSH, HZH = X, HTH", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#examples", "k": "HZH X identity Hadamard phase interference worked example"},
    {"t": "One-qubit gate sequence lab", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#lab", "k": "interactive gate product matrix calculator Bloch vector"},
    {"t": "CNOT and Bell states", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#bell", "k": "CNOT controlled NOT Bell state entanglement Phi Psi singlet"},
    {"t": "The twelve circuit challenges", "p": "Quantum Circuit Challenge", "u": "circuit-game.html#challenges", "k": "challenges answers solutions circuit puzzles"},
    {"t": "CHSH Bell Test: how to play", "p": "CHSH Bell Test", "u": "chsh-game.html#how", "k": "CHSH game controls angle sliders run bell test optimal angles reset counts speed"},
    {"t": "Entangled singlet pair", "p": "CHSH Bell Test", "u": "chsh-game.html#setup", "k": "entangled pair singlet state Alice Bob settings outcomes plus minus one"},
    {"t": "Correlators E(a, b)", "p": "CHSH Bell Test", "u": "chsh-game.html#correlators", "k": "correlator E(a,b) -cos(a-b) P(same) P(different) quantum prediction derivation"},
    {"t": "The CHSH number S", "p": "CHSH Bell Test", "u": "chsh-game.html#s-value", "k": "CHSH S E00 E01 E10 E11 optimal angles 2.828"},
    {"t": "Why classical models stop at 2", "p": "CHSH Bell Test", "u": "chsh-game.html#classical", "k": "local hidden variables answer sheet CHSH inequality bound 2 realism locality free choice Bell"},
    {"t": "Tsirelson's bound 2√2", "p": "CHSH Bell Test", "u": "chsh-game.html#quantum", "k": "Tsirelson bound 2 root 2 quantum maximum incompatible observables S calculator"},
    {"t": "Counting noise in a Bell test", "p": "CHSH Bell Test", "u": "chsh-game.html#noise", "k": "statistical fluctuations standard deviation sqrt(8/N) finite pairs histogram"},
    {"t": "What a Bell violation means", "p": "CHSH Bell Test", "u": "chsh-game.html#meaning", "k": "Bell theorem no signalling nonlocality Aspect Nobel 2022 loophole"},
    {"t": "Projectors quiz", "p": "Projectors", "u": "projectors.html#quiz", "k": "projector quiz rank trace eigenvalues 0 1 Born rule state after measurement I-P degeneracy"},
    {"t": "Qubit projectors quiz", "p": "Qubit projectors and the Bloch sphere", "u": "qubit-projectors.html#quiz", "k": "qubit projector quiz Bloch vector Pauli identity unit vector mixed state probability (1+r.s)/2"},
    {"t": "Bloch sphere quiz", "p": "Bloch Sphere Explorer", "u": "bloch-sphere-game.html#quiz", "k": "Bloch sphere quiz theta phi P(0) relative phase orthogonal opposite points spin direction mixed state"},
    {"t": "BB84 quiz", "p": "BB84 Secret Key Game", "u": "bb84-game.html#quiz", "k": "BB84 quiz sifting QBER intercept resend 25% 11% threshold bases incompatible"},
    {"t": "What Part I is about", "p": "Overview and review quiz", "u": "part-1.html#about", "k": "what part i is about"},
    {"t": "Learning path", "p": "Overview and review quiz", "u": "part-1.html#path", "k": "learning path"},
    {"t": "Concept map", "p": "Overview and review quiz", "u": "part-1.html#map", "k": "concept map"},
    {"t": "Key formulas cheat sheet", "p": "Overview and review quiz", "u": "part-1.html#formulas", "k": "key formulas cheat sheet"},
    {"t": "Games for Part I", "p": "Overview and review quiz", "u": "part-1.html#games", "k": "games for part i"},
    {"t": "Review quiz", "p": "Overview and review quiz", "u": "part-1.html#quiz", "k": "review quiz"},
    {"t": "Where next", "p": "Overview and review quiz", "u": "part-1.html#next", "k": "where next"},
    {"t": "Overview: what Part II is about", "p": "Overview and review quiz", "u": "part-2.html#overview", "k": "overview: what part ii is about"},
    {"t": "Learning path", "p": "Overview and review quiz", "u": "part-2.html#path", "k": "learning path"},
    {"t": "Concept map", "p": "Overview and review quiz", "u": "part-2.html#map", "k": "concept map"},
    {"t": "Key formulas", "p": "Overview and review quiz", "u": "part-2.html#formulas", "k": "key formulas"},
    {"t": "Related games", "p": "Overview and review quiz", "u": "part-2.html#games", "k": "related games"},
    {"t": "Review quiz", "p": "Overview and review quiz", "u": "part-2.html#quiz", "k": "review quiz"},
    {"t": "Where this leads", "p": "Overview and review quiz", "u": "part-2.html#next", "k": "where this leads"},
    {"t": "What Part III is about", "p": "Overview and review quiz", "u": "part-3.html#overview", "k": "what part iii is about"},
    {"t": "Learning path", "p": "Overview and review quiz", "u": "part-3.html#path", "k": "learning path"},
    {"t": "Concept map", "p": "Overview and review quiz", "u": "part-3.html#map", "k": "concept map"},
    {"t": "Key formulas", "p": "Overview and review quiz", "u": "part-3.html#formulas", "k": "key formulas"},
    {"t": "Related games", "p": "Overview and review quiz", "u": "part-3.html#games", "k": "related games"},
    {"t": "Review quiz", "p": "Overview and review quiz", "u": "part-3.html#quiz", "k": "review quiz"},
    {"t": "Summary", "p": "Overview and review quiz", "u": "part-3.html#summary", "k": "summary"},
    {"t": "Maths words", "p": "Glossary (word list)", "u": "glossary.html#maths", "k": "maths words"},
    {"t": "Spin, magnets and light", "p": "Glossary (word list)", "u": "glossary.html#spin-light", "k": "spin, magnets and light"},
    {"t": "Quantum states", "p": "Glossary (word list)", "u": "glossary.html#states", "k": "quantum states"},
    {"t": "Part I · kets and state space", "p": "Glossary (word list)", "u": "glossary.html#state-space", "k": "part i · kets and state space"},
    {"t": "Part I · operators and observables", "p": "Glossary (word list)", "u": "glossary.html#operators", "k": "part i · operators and observables"},
    {"t": "Measurement", "p": "Glossary (word list)", "u": "glossary.html#measuring", "k": "measurement"},
    {"t": "Part I · position, momentum and wave functions", "p": "Glossary (word list)", "u": "glossary.html#waves", "k": "part i · position, momentum and wave functions"},
    {"t": "Part II · time evolution", "p": "Glossary (word list)", "u": "glossary.html#dynamics", "k": "part ii · time evolution"},
    {"t": "Part II · the harmonic oscillator", "p": "Glossary (word list)", "u": "glossary.html#oscillator", "k": "part ii · the harmonic oscillator"},
    {"t": "Part II · probability flow and gauge", "p": "Glossary (word list)", "u": "glossary.html#flow-gauge", "k": "part ii · probability flow and gauge"},
    {"t": "Part III · rotations and angular momentum", "p": "Glossary (word list)", "u": "glossary.html#rotations", "k": "part iii · rotations and angular momentum"},
    {"t": "Part III · mixed states", "p": "Glossary (word list)", "u": "glossary.html#ensembles", "k": "part iii · mixed states"},
    {"t": "Circuits and Bell tests", "p": "Glossary (word list)", "u": "glossary.html#bell", "k": "circuits and bell tests"},
    {"t": "Secret keys (BB84)", "p": "Glossary (word list)", "u": "glossary.html#crypto", "k": "secret keys (bb84)"},
    {"t": "A–Z index", "p": "Glossary (word list)", "u": "glossary.html#a-z", "k": "a–z index"},
    {"t": "How this wiki is organised", "p": "Home", "u": "index.html#organisation", "k": "how this wiki is organised"},
    {"t": "Start here", "p": "Home", "u": "index.html#start", "k": "start here"},
    {"t": "Play and learn", "p": "Home", "u": "index.html#games", "k": "play and learn"},
    {"t": "Symbols used on this site", "p": "Home", "u": "index.html#notation", "k": "symbols used on this site"},
    {"t": "About", "p": "Home", "u": "index.html#about", "k": "about"},
    {"t": "Part I: states and measurement", "p": "All minigames", "u": "minigames.html#part-1", "k": "part i: states and measurement"},
    {"t": "Parts II–III: motion and rotation", "p": "All minigames", "u": "minigames.html#parts-2-3", "k": "parts ii–iii: motion and rotation"},
    {"t": "Quantum information", "p": "All minigames", "u": "minigames.html#quantum-info", "k": "quantum information"},
    {"t": "What each game teaches", "p": "All minigames", "u": "minigames.html#learn", "k": "what each game teaches"},
    {"t": "Tips", "p": "All minigames", "u": "minigames.html#tips", "k": "tips"},
    {"t": "Credits", "p": "All minigames", "u": "minigames.html#credits", "k": "credits"},
    {"t": "What is a projector?", "p": "Projectors", "u": "projectors.html#what", "k": "projector projection hermitian eigenvalue keep remove subspace"},
    {"t": "Rank: how much does it keep?", "p": "Projectors", "u": "projectors.html#rank", "k": "rank trace dimension line plane space"},
    {"t": "Example with four basis states", "p": "Projectors", "u": "projectors.html#example", "k": "four 4 basis diagonal matrix rank 1 2 3 4 identity"},
    {"t": "Projectors in a measurement", "p": "Projectors", "u": "projectors.html#measurement", "k": "born rule probability measurement state after update luders"},
    {"t": "Try it: four-level projector", "p": "Projectors", "u": "projectors.html#try", "k": "simulator interactive sliders probability"},
    {"t": "What the rank tells you", "p": "Projectors", "u": "projectors.html#meaning", "k": "information degeneracy outcome coarse"},
    {"t": "Qubit projectors: the goal", "p": "Qubit projectors", "u": "qubit-projectors.html#goal", "k": "rank one projector qubit bloch vector unit"},
    {"t": "Pauli matrices", "p": "Qubit projectors", "u": "qubit-projectors.html#tools", "k": "pauli sigma x y z identity basis matrices trace"},
    {"t": "Step 1: Pauli basis", "p": "Qubit projectors", "u": "qubit-projectors.html#step1", "k": "expand linear combination hermitian basis"},
    {"t": "Step 2: Rank-one condition (trace = 1)", "p": "Qubit projectors", "u": "qubit-projectors.html#step2", "k": "trace alpha one half rank"},
    {"t": "Step 3: Projector condition (unit length)", "p": "Qubit projectors", "u": "qubit-projectors.html#step3", "k": "square idempotent length unit pauli identity"},
    {"t": "Step 4: Bloch sphere picture", "p": "Qubit projectors", "u": "qubit-projectors.html#step4", "k": "bloch sphere examples ket 0 1 plus minus pure state density matrix"},
    {"t": "Projector builder", "p": "Qubit projectors", "u": "qubit-projectors.html#builder", "k": "interactive matrix eigenvalues mixed state"},
    {"t": "Why Eve gets caught", "p": "BB84", "u": "bb84-game.html#eve", "k": "intercept resend error 25 percent"},
    {"t": "Key-rate formula", "p": "BB84", "u": "bb84-game.html#rate", "k": "binary entropy h2 rate 11 percent"}
  ];

  var page = document.body.getAttribute('data-page') || '';
  var main = document.getElementById('main');

  /* ---------- Dark mode ---------- */
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme');
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function currentTheme() {
    return root.getAttribute('data-theme') || (darkQuery && darkQuery.matches ? 'dark' : 'light');
  }
  function paintThemeButton() {
    if (!themeBtn) return;
    var dark = currentTheme() === 'dark';
    var icon = document.getElementById('theme-icon');
    var text = document.getElementById('theme-text');
    if (icon) icon.textContent = dark ? '☀' : '◐';
    if (text) text.textContent = dark ? 'Light mode' : 'Dark mode';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('quantum-wiki-theme', next); } catch (e) {}
      paintThemeButton();
    });
  }
  paintThemeButton();

  /* ---------- Headings of this page (for contents lists) ---------- */
  var headings = main ? Array.prototype.slice.call(main.querySelectorAll('h2[id]')) : [];
  function headingText(h) {
    if (h.getAttribute('data-toc')) return h.getAttribute('data-toc');
    var clone = h.cloneNode(true);
    var num = clone.querySelector('.step-num');
    if (num) num.remove();
    return clone.textContent.trim();
  }

  /* ---------- Sidebar ---------- */
  var sidebar = document.getElementById('sidebar');
  if (sidebar) {
    var box = document.createElement('div');
    box.className = 'search-box';
    box.innerHTML = '<label class="side-heading" for="search">Search</label>' +
      '<input type="search" id="search" placeholder="Search the wiki…" autocomplete="off" aria-controls="search-results">' +
      '<div id="search-results" class="search-results" aria-live="polite"></div>';
    sidebar.appendChild(box);

    NAV.forEach(function (group) {
      var holder = sidebar;
      var hasActive = group.items.some(function (it) { return it.id === page; });
      if (group.id) {
        holder = document.createElement('details');
        holder.className = 'nav-group';
        if (hasActive) holder.open = true;
        var sum = document.createElement('summary');
        sum.className = 'side-heading';
        sum.textContent = group.group;
        holder.appendChild(sum);
        sidebar.appendChild(holder);
      } else {
        var head = document.createElement('div');
        head.className = 'side-heading';
        head.textContent = group.group;
        sidebar.appendChild(head);
      }
      group.items.forEach(function (item) {
        var a = document.createElement('a');
        a.className = 'nav-link';
        a.href = item.u;
        if (item.n) {
          var num = document.createElement('span');
          num.className = 'nav-num';
          num.textContent = item.n;
          a.appendChild(num);
        }
        a.appendChild(document.createTextNode(item.t));
        if (item.tag) {
          var tg = document.createElement('span');
          tg.className = 'nav-tag';
          tg.textContent = item.tag;
          a.appendChild(tg);
        }
        if (item.id === page) {
          a.classList.add('active');
          a.setAttribute('aria-current', 'page');
        }
        holder.appendChild(a);
        if (item.id === page && headings.length > 1) {
          var subs = document.createElement('div');
          subs.className = 'subs';
          headings.forEach(function (h) {
            var s = document.createElement('a');
            s.className = 'nav-sub';
            s.href = '#' + h.id;
            s.textContent = headingText(h);
            subs.appendChild(s);
          });
          holder.appendChild(subs);
        }
      });
    });

    var note = document.createElement('p');
    note.className = 'sidebar-note';
    note.textContent = 'A small, growing wiki on quantum mechanics and quantum information, written in plain words.';
    sidebar.appendChild(note);
  }

  /* ---------- Automatic breadcrumb and Previous / Next ----------
     <nav class="breadcrumb" data-auto></nav> and
     <nav class="next-prev" data-auto></nav> are filled from NAV. */
  var flat = [];
  NAV.forEach(function (g) { g.items.forEach(function (it) { flat.push({ item: it, group: g }); }); });
  var here = -1;
  flat.forEach(function (f, i) { if (f.item.id === page) here = i; });
  function label(it) { return (it.n ? it.n.replace('+', '') + ' · ' : '') + it.t; }
  var crumb = document.querySelector('.breadcrumb[data-auto]');
  if (crumb && here >= 0) {
    var g0 = flat[here].group;
    var parts = [['Home', 'index.html']];
    if (g0.id) {
      var hub = g0.items[0];
      parts.push([g0.group, hub.id === page ? null : hub.u]);
    }
    if (page !== 'home' && !(g0.id && g0.items[0].id === page)) parts.push([flat[here].item.t, null]);
    parts.forEach(function (p, i) {
      if (i) { var sep = document.createElement('span'); sep.textContent = '›'; crumb.appendChild(sep); }
      var x = document.createElement(p[1] ? 'a' : 'span');
      if (p[1]) x.href = p[1];
      x.textContent = p[0];
      crumb.appendChild(x);
    });
  }
  var np = document.querySelector('.next-prev[data-auto]');
  if (np && here >= 0) {
    var prev = here > 0 ? flat[here - 1].item : null;
    var next = here < flat.length - 1 ? flat[here + 1].item : null;
    if (prev) {
      var pa = document.createElement('a');
      pa.href = prev.u;
      pa.innerHTML = '<small>← Previous</small>';
      pa.appendChild(document.createTextNode(label(prev)));
      np.appendChild(pa);
    }
    if (next) {
      var na = document.createElement('a');
      na.className = 'next';
      na.href = next.u;
      na.innerHTML = '<small>Next →</small>';
      na.appendChild(document.createTextNode(label(next)));
      np.appendChild(na);
    }
  }
  window.QW = window.QW || {};
  window.QW.NAV = NAV;

  /* ---------- Mobile menu ---------- */
  var menu = document.getElementById('menu');
  function closeMenu() {
    if (!sidebar || !menu) return;
    sidebar.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
  }
  if (menu && sidebar) {
    menu.addEventListener('click', function () {
      var open = sidebar.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    });
    sidebar.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
  }

  /* ---------- "On this page" ---------- */
  var toc = document.getElementById('toc');
  if (toc) {
    if (headings.length > 1) {
      var title = document.createElement('div');
      title.className = 'toc-title';
      title.textContent = 'On this page';
      toc.appendChild(title);
      headings.forEach(function (h) {
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = headingText(h);
        toc.appendChild(a);
      });
    } else {
      toc.style.visibility = 'hidden';
    }
  }
  function markActiveSection() {
    if (!headings.length) return;
    var active = headings[0].id;
    headings.forEach(function (h) { if (h.getBoundingClientRect().top < 140) active = h.id; });
    document.querySelectorAll('.toc a, .nav-sub').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + active);
    });
  }
  window.addEventListener('scroll', markActiveSection, { passive: true });
  markActiveSection();

  /* ---------- Search ---------- */
  var search = document.getElementById('search');
  var results = document.getElementById('search-results');
  if (search && results) {
    var runSearch = function () {
      var q = search.value.trim().toLowerCase();
      results.replaceChildren();
      if (!q) { results.classList.remove('open'); return; }
      var words = q.split(/\s+/);
      var hits = SEARCH.filter(function (s) {
        var hay = (s.t + ' ' + s.p + ' ' + s.k).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      }).slice(0, 8);
      if (hits.length) {
        hits.forEach(function (s, i) {
          var a = document.createElement('a');
          a.href = s.u;
          a.textContent = s.t;
          var small = document.createElement('small');
          small.textContent = s.p;
          a.appendChild(small);
          if (i === 0) a.classList.add('hl');
          a.addEventListener('click', function () { results.classList.remove('open'); search.value = ''; closeMenu(); });
          results.appendChild(a);
        });
      } else {
        var p = document.createElement('p');
        p.textContent = 'Nothing found. Try another word.';
        results.appendChild(p);
      }
      results.classList.add('open');
    };
    search.addEventListener('input', runSearch);
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { results.classList.remove('open'); search.blur(); }
      if (e.key === 'Enter') {
        var first = results.querySelector('a');
        if (first) { e.preventDefault(); first.click(); }
      }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.search-box')) results.classList.remove('open');
    });
  }

  /* ---------- Maths ---------- */
  window.QW.renderMath = function (el) {
    if (window.renderMathInElement) {
      window.renderMathInElement(el || document.body, {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false
      });
    }
  };
  window.QW.renderMath(main || document.body);
})();
