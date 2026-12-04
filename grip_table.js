// Made by tools/make_grip_table.py from grips/grip_table.json and grips/reference/. Do not edit by hand.
(function (root) { const T = {
 "limits": {
  "thumb": [
   50,
   80
  ],
  "index": [
   80,
   96.1,
   84.6
  ],
  "middle": [
   80,
   101.7,
   75.9
  ],
  "ring": [
   84.5,
   105.9,
   77.6
  ],
  "pinky": [
   90.7,
   99.1,
   71.3
  ]
 },
 "limitSources": {
  "thumb": [
   "aaos_hendriks_2020",
   "aaos_hendriks_2020"
  ],
  "index": [
   "aaos_hendriks_2020",
   "contactpose_p95",
   "contactpose_p95"
  ],
  "middle": [
   "aaos_hendriks_2020",
   "contactpose_p95",
   "contactpose_p95"
  ],
  "ring": [
   "contactpose_p95",
   "contactpose_p95",
   "contactpose_p95"
  ],
  "pinky": [
   "contactpose_p95",
   "contactpose_p95",
   "contactpose_p95"
  ]
 },
 "activeRange": {
  "thumb": [
   50,
   80
  ],
  "index": [
   80,
   90,
   65
  ],
  "middle": [
   80,
   90,
   65
  ],
  "ring": [
   80,
   90,
   65
  ],
  "pinky": [
   80,
   90,
   65
  ]
 },
 "activeRangeSource": "aaos_hendriks_2020",
 "sources": {
  "lee_jung_2014": "K.-S. Lee and M.-C. Jung, Flexion and Extension Angles of Resting Fingers and Wrist. International Journal of Occupational Safety and Ergonomics 20(1), 91-101, 2014. doi:10.1080/10803548.2014.11077038. Tables 3-7, forearm neutral, shoulder flexion 0 (arm hanging), mean of 20 people measured with motion capture.",
  "aaos_hendriks_2020": "Normal range of motion according to the AAOS (American Academy of Orthopaedic Surgeons), as tabled in the supplementary content of Hendriks et al., Plastic and Reconstructive Surgery Global Open 8(6), 2020 (finger values there from Richard and Parry: median of the right index finger).",
  "contactpose_p95": "The 95th percentile bend over all 50 ContactPose grasps (grips/reference/contactpose.json): real hands round real objects bend this far, which is more than the clinical active range in some joints.",
  "contactpose_thumb_base": "Where the thumb's first bone points in the palm's frame over all 2,597 ContactPose hands (grips/reference/contactpose.json, thumb_base): the fist folds it as far into the palm (95th percentile, palmar) and as close to the index finger (5th percentile, side) as measured hands go.",
  "aaos_1965": "American Academy of Orthopaedic Surgeons, Joint Motion: Method of Measuring and Recording (1965), the normal values most range-of-motion tables repeat: the thumb's base (CMC) opens away from the palm (palmar abduction) up to 70 degrees.",
  "nra_rule2": "National Rifle Association, the three fundamental rules of safe gun handling, rule 2: always keep your finger off the trigger until ready to shoot (https://www.nrafamily.org/content/nra-s-rules-of-gun-safety-explained); the finger rests outside the trigger guard along the side of the frame. Its outer joints are kept straight (0 degrees, the AAOS extension, aaos_hendriks_2020).",
  "contactpose": "ContactPose: A Dataset of Grasps with Object Contact and Hand Pose. S. Brahmbhatt, C. Tang, C. D. Twigg, C. C. Kemp, J. Hays. ECCV 2020. https://contactpose.cc.gatech.edu/ (data: MIT licence, https://github.com/facebookresearch/ContactPose)",
  "contactpose_seat": "contactpose (Brahmbhatt et al., ECCV 2020, MIT licence): the handle's line in the palm frame, see tools/measure_seat.py"
 },
 "recipes": [
  {
   "id": "open",
   "label": "Open",
   "hands": 1,
   "stage": 3,
   "shape": "Flat hand: every finger and thumb joint straight.",
   "labels": [],
   "bend": {
    "thumb": [
     0.0,
     0.0
    ],
    "index": [
     0.0,
     0.0,
     0.0
    ],
    "middle": [
     0.0,
     0.0,
     0.0
    ],
    "ring": [
     0.0,
     0.0,
     0.0
    ],
    "pinky": [
     0.0,
     0.0,
     0.0
    ]
   },
   "source": "aaos_hendriks_2020 (extension 0 at every finger joint)"
  },
  {
   "id": "relaxed",
   "label": "Relaxed",
   "hands": 1,
   "stage": 3,
   "shape": "The resting hand with the arm hanging.",
   "labels": [],
   "bend": {
    "thumb": [
     43.0,
     9.0
    ],
    "index": [
     27.0,
     26.0,
     10.0
    ],
    "middle": [
     32.0,
     27.0,
     10.0
    ],
    "ring": [
     24.0,
     32.0,
     8.0
    ],
    "pinky": [
     29.0,
     34.0,
     12.0
    ]
   },
   "source": "lee_jung_2014"
  },
  {
   "id": "fist",
   "label": "Fist",
   "hands": 1,
   "stage": 3,
   "shape": "Closed until the fingers meet the palm and each other, or reach their limit. Each finger shares its curl over its joints as its range allows; the thumb closes last, over the fingers.",
   "labels": [],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "palm",
    "neighbour",
    "self"
   ],
   "source": "limits",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base"
  },
  {
   "id": "sword",
   "label": "Sword",
   "hands": 1,
   "stage": 6,
   "shape": "",
   "labels": [
    "Sword",
    "Axe",
    "Mace",
    "Hammer",
    "Mallet",
    "Club"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 14.495,
    "tilt": 3.555,
    "where": [
     -0.143,
     0.187,
     0.383
    ],
    "thick": 29.263,
    "thickRange": [
     25.238,
     34.032
    ],
    "end": "thumb",
    "carry": false,
    "from": [
     "hammer"
    ],
    "why": "a hammer handle, held for use: its line across the palm and where the hand holds it",
    "source": "contactpose_seat",
    "slantRange": [
     14.495,
     42.645
    ],
    "roll": "edge",
    "fist": true,
    "slantMedian": 30.819,
    "slantSource": "contactpose_seat_p5",
    "depthOn": "handle"
   },
   "reference": {
    "thumb": [
     30.2,
     12.5
    ],
    "index": [
     42.6,
     64.7,
     40.5
    ],
    "middle": [
     60.8,
     86.4,
     50.8
    ],
    "ring": [
     68.9,
     87.8,
     43.6
    ],
    "pinky": [
     72.9,
     79.6,
     46.6
    ]
   },
   "referenceFrom": [
    "use/knife",
    "use/hammer",
    "use/flashlight",
    "use/pan"
   ]
  },
  {
   "id": "dagger",
   "label": "Dagger",
   "hands": 1,
   "stage": 6,
   "shape": "",
   "labels": [
    "Dagger",
    "Knife"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 27.479,
    "tilt": 13.999,
    "where": [
     -0.198,
     0.155,
     0.287
    ],
    "thick": 19.712,
    "thickRange": [
     12.063,
     22.821
    ],
    "end": "thumb",
    "carry": false,
    "from": [
     "knife"
    ],
    "why": "a knife, held for use",
    "source": "contactpose_seat",
    "slantRange": [
     27.479,
     53.828
    ],
    "roll": "edge",
    "fist": true,
    "slantMedian": 38.673,
    "slantSource": "contactpose_seat_p5",
    "depthOn": "handle"
   },
   "reference": {
    "thumb": [
     30.2,
     16.7
    ],
    "index": [
     41.1,
     69.5,
     40.5
    ],
    "middle": [
     57.5,
     86.4,
     50.8
    ],
    "ring": [
     67.7,
     89.9,
     45.3
    ],
    "pinky": [
     72.7,
     80.0,
     48.9
    ]
   },
   "referenceFrom": [
    "use/knife",
    "use/toothbrush"
   ]
  },
  {
   "id": "wrap",
   "label": "Wrap",
   "hands": 1,
   "stage": 6,
   "shape": "",
   "labels": [
    "Cup",
    "Torch",
    "Bottle"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 8.114,
    "tilt": 2.635,
    "where": [
     -0.094,
     0.61,
     0.706
    ],
    "thick": 74.311,
    "thickRange": [
     67.873,
     78.276
    ],
    "end": "either",
    "carry": false,
    "from": [
     "cup"
    ],
    "why": "a cup round its body",
    "source": "contactpose_seat",
    "slantRange": [
     -0.02,
     28.264
    ]
   },
   "reference": {
    "thumb": [
     26.0,
     17.1
    ],
    "index": [
     39.1,
     60.2,
     40.2
    ],
    "middle": [
     49.9,
     82.1,
     46.5
    ],
    "ring": [
     48.2,
     82.9,
     42.1
    ],
    "pinky": [
     45.9,
     69.9,
     43.1
    ]
   },
   "referenceFrom": [
    "use/water_bottle",
    "use/mug",
    "use/flashlight",
    "use/cup"
   ]
  },
  {
   "id": "staff",
   "label": "Staff",
   "hands": 2,
   "stage": 6,
   "shape": "",
   "labels": [
    "Staff",
    "Spear",
    "Hoe"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 14.495,
    "tilt": 3.555,
    "where": [
     -0.143,
     0.187,
     0.383
    ],
    "thick": 29.263,
    "thickRange": [
     25.238,
     34.032
    ],
    "end": "thumb",
    "carry": true,
    "from": [
     "hammer"
    ],
    "why": "carried in one hand round the shaft like a handle (the owner, 4 Dec: one hand to carry, two to use); the two-hand use grip is stage 8",
    "source": "contactpose_seat",
    "slantRange": [
     14.495,
     42.645
    ],
    "fist": true,
    "slantMedian": 30.819,
    "slantSource": "contactpose_seat_p5",
    "depthOn": "handle"
   },
   "reference": {
    "thumb": [
     31.2,
     12.5
    ],
    "index": [
     46.6,
     64.7,
     42.4
    ],
    "middle": [
     62.9,
     88.0,
     51.2
    ],
    "ring": [
     69.8,
     91.6,
     43.6
    ],
    "pinky": [
     74.2,
     83.7,
     46.6
    ]
   },
   "referenceFrom": [
    "use/pan",
    "use/hammer"
   ]
  },
  {
   "id": "pistol",
   "label": "Pistol",
   "hands": 1,
   "stage": 7,
   "shape": "Grip deep in the palm, the middle, ring and little fingers round it below the trigger guard; the index finger straight along the frame; the thumb high on the other side, not folded over the fingers.",
   "labels": [
    "Pistol"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 30.819,
    "tilt": 3.555,
    "where": [
     -0.143,
     0.187,
     0.383
    ],
    "thick": 29.263,
    "thickRange": [
     25.238,
     34.032
    ],
    "end": "thumb",
    "carry": false,
    "from": [
     "hammer"
    ],
    "why": "the grip held in the palm as measured hands hold a handle (a hammer's); the frame and barrel turned to point where the index finger points",
    "source": "contactpose_seat",
    "slantRange": [
     14.495,
     42.645
    ],
    "roll": "index",
    "indexOut": true
   },
   "out": {
    "index": {
     "source": "nra_rule2",
     "why": "the index finger lies straight along the side of the frame, off the trigger"
    }
   },
   "reference": {
    "thumb": [
     27.5,
     13.0
    ],
    "index": [
     42.6,
     64.7,
     40.2
    ],
    "middle": [
     60.8,
     82.1,
     50.2
    ],
    "ring": [
     68.9,
     82.9,
     42.1
    ],
    "pinky": [
     74.2,
     69.9,
     43.1
    ]
   },
   "referenceFrom": [
    "use/hammer",
    "use/flashlight"
   ]
  },
  {
   "id": "shield",
   "label": "Shield",
   "hands": 1,
   "stage": 7,
   "shape": "The handle in the fist; the shield's back along the forearm with a small gap, its face away from the body.",
   "labels": [
    "Shield"
   ],
   "toward": {
    "thumb": [
     44.9,
     62.0
    ],
    "index": [
     80,
     96.1,
     84.6
    ],
    "middle": [
     80,
     101.7,
     75.9
    ],
    "ring": [
     84.5,
     105.9,
     77.6
    ],
    "pinky": [
     90.7,
     99.1,
     71.3
    ]
   },
   "stops": [
    "prop",
    "palm",
    "neighbour",
    "self"
   ],
   "source": "contactpose",
   "towardSource": {
    "fingers": "limits",
    "thumb": "contactpose_p95"
   },
   "thumbBase": [
    43.1,
    -11.3
   ],
   "thumbBaseSource": "contactpose_thumb_base",
   "thumbBaseMax": 70,
   "thumbBaseMaxSource": "aaos_1965",
   "thumbOpen": 13.4,
   "thumbOpenSource": "contactpose_thumb_base",
   "seat": {
    "slant": 30.819,
    "tilt": 3.555,
    "where": [
     -0.143,
     0.187,
     0.383
    ],
    "thick": 29.263,
    "thickRange": [
     25.238,
     34.032
    ],
    "end": "either",
    "carry": false,
    "from": [
     "hammer"
    ],
    "why": "the handle in the fist as measured hands hold a handle; the shield turned so its back lies along the forearm (a handle at the middle, a buckler: square to the forearm, in front of the fist)",
    "source": "contactpose_seat",
    "slantRange": [
     14.495,
     42.645
    ],
    "roll": "forearm",
    "guard": false,
    "depthOn": "handle"
   },
   "reference": {
    "thumb": [
     31.2,
     12.5
    ],
    "index": [
     46.6,
     64.7,
     42.4
    ],
    "middle": [
     62.9,
     88.0,
     51.2
    ],
    "ring": [
     69.8,
     91.6,
     43.6
    ],
    "pinky": [
     74.2,
     83.7,
     46.6
    ]
   },
   "referenceFrom": [
    "use/hammer",
    "use/pan"
   ]
  }
 ]
};
  if (typeof module !== "undefined" && module.exports) module.exports = T; if (root) root.MeshGripTable = T;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
