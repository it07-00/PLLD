<?php
/**
 * Copy file này thành `config.php` trên hosting iNET và điền thông tin thật.
 * KHÔNG commit `config.php` chứa mật khẩu lên Git công khai.
 */
return [
    'db_host' => 'localhost',
    'db_name' => 'ten_database_cua_ban',
    'db_user' => 'ten_user_mysql',
    'db_pass' => 'mat_khau_mysql',
    'db_charset' => 'utf8mb4',

    // Chỉ dùng khi bảng tài khoản trống. Xóa sau khi tạo quản trị viên.
    'initial_admin_password' => '',
];
