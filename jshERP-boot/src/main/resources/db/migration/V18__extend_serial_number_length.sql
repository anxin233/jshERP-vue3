-- 扩展序列号相关字段长度（上游 2026-11-24 9db579e / 2464844）

SET @sn_list_need_alter = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'jsh_depot_item'
      AND COLUMN_NAME = 'sn_list'
      AND IFNULL(CHARACTER_MAXIMUM_LENGTH, 0) < 12500
);

SET @ddl_sn_list = IF(
    @sn_list_need_alter > 0,
    'ALTER TABLE `jsh_depot_item` MODIFY COLUMN `sn_list` varchar(12500) NULL DEFAULT NULL COMMENT ''序列号列表''',
    'SELECT 1'
);

PREPARE stmt_sn_list FROM @ddl_sn_list;
EXECUTE stmt_sn_list;
DEALLOCATE PREPARE stmt_sn_list;

SET @serial_number_need_alter = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'jsh_serial_number'
      AND COLUMN_NAME = 'serial_number'
      AND IFNULL(CHARACTER_MAXIMUM_LENGTH, 0) < 600
);

SET @ddl_serial_number = IF(
    @serial_number_need_alter > 0,
    'ALTER TABLE `jsh_serial_number` MODIFY COLUMN `serial_number` varchar(600) NULL DEFAULT NULL COMMENT ''序列号''',
    'SELECT 1'
);

PREPARE stmt_serial_number FROM @ddl_serial_number;
EXECUTE stmt_serial_number;
DEALLOCATE PREPARE stmt_serial_number;
