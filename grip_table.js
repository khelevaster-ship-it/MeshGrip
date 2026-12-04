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
  "contactpose": "ContactPose: A Dataset of Grasps with Object Contact and Hand Pose. S. Brahmbhatt, C. Tang, C. D. Twigg, C. C. Kemp, J. Hays. ECCV 2020. https://contactpose.cc.gatech.edu/ (data: MIT licence, https://github.com/facebookresearch/ContactPose)"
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
   "thumbBaseMaxSource": "aaos_1965"
  },
  {
   "id": "sword",
   "label": "Sword",
   "hands": 1,
   "stage": 5,
   "shape": "",
   "labels": [
    "Sword",
    "Axe",
    "Mace",
    "Hammer"
   ],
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
   ],
   "source": "contactpose"
  },
  {
   "id": "dagger",
   "label": "Dagger",
   "hands": 1,
   "stage": 5,
   "shape": "",
   "labels": [
    "Dagger",
    "Knife"
   ],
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
   ],
   "source": "contactpose"
  },
  {
   "id": "wrap",
   "label": "Wrap",
   "hands": 1,
   "stage": 5,
   "shape": "",
   "labels": [
    "Cup",
    "Torch",
    "Bottle"
   ],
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
   ],
   "source": "contactpose"
  },
  {
   "id": "staff",
   "label": "Staff",
   "hands": 2,
   "stage": 8,
   "shape": "",
   "labels": [
    "Staff",
    "Spear"
   ],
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
   ],
   "source": "contactpose"
  },
  {
   "id": "pistol",
   "label": "Pistol",
   "hands": 1,
   "stage": 7,
   "shape": "",
   "labels": [
    "Pistol"
   ],
   "missing": "No public measured pistol grip with a free licence yet: greyed as reference missing."
  },
  {
   "id": "shield",
   "label": "Shield",
   "hands": 1,
   "stage": 7,
   "shape": "",
   "labels": [
    "Shield"
   ],
   "missing": "No public measured shield grip with a free licence yet: greyed as reference missing."
  }
 ]
};
  if (typeof module !== "undefined" && module.exports) module.exports = T; if (root) root.MeshGripTable = T;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
