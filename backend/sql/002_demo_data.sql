-- Fresh-install demo configuration from the local facility setup.

-- Only dormitories, rooms, and machine configuration are included.

-- Reports, active cycles, user accounts, and temporary maintenance state are excluded.

USE laundrylab;

INSERT INTO dormitory (dormitory_id, name, is_active) VALUES
  (1, 'A棟宿舍', 1),
  (2, 'B棟宿舍', 1),
  (3, '福星宿舍', 1);

INSERT INTO laundry_room (room_id, dormitory_id, name, location, entrance_side, is_active) VALUES
  (1, 1, '一樓洗衣間', '一樓東側', 'RIGHT', 1),
  (2, 1, '二樓洗衣間', NULL, 'RIGHT', 1),
  (3, 2, '一樓洗衣間', 'B棟1樓', 'RIGHT', 1),
  (4, 2, '二樓洗衣間', 'B棟2樓', 'RIGHT', 1),
  (5, 3, '一樓洗衣間', '福星1樓', 'RIGHT', 1),
  (6, 3, '二樓洗衣間', '福星2樓', 'RIGHT', 1);

INSERT INTO machine (machine_id, room_id, machine_code, layout_x, layout_y, default_cycle_seconds, signal_source, is_active) VALUES
  (1, 1, 'A01', 18, 31, 60, 'TEST_PAGE', 1),
  (2, 1, 'A02', 50, 31, 60, 'TEST_PAGE', 1),
  (3, 1, 'A03', 82, 31, 120, 'TEST_PAGE', 1),
  (4, 1, 'A04', 18, 76, 1800, 'TEST_PAGE', 1),
  (5, 1, 'A05', 50, 76, 1800, 'TEST_PAGE', 1),
  (6, 2, 'A6', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (7, 2, 'A7', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (8, 2, 'A8', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (9, 2, 'A9', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (10, 2, 'A10', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (11, 3, 'B01', NULL, NULL, 120, 'TEST_PAGE', 1),
  (12, 3, 'B02', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (13, 3, 'B03', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (14, 3, 'B04', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (15, 3, 'B05', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (16, 4, 'B06', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (17, 4, 'B07', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (18, 4, 'B08', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (19, 4, 'B09', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (20, 4, 'B10', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (21, 5, 'F01', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (22, 5, 'F02', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (23, 5, 'F03', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (24, 5, 'F04', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (25, 5, 'F05', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (26, 5, 'F06', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (27, 6, 'F07', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (28, 6, 'F08', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (29, 6, 'F09', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (30, 6, 'F10', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (31, 6, 'F11', NULL, NULL, 1800, 'TEST_PAGE', 1),
  (32, 6, 'F12', NULL, NULL, 1800, 'TEST_PAGE', 1);
