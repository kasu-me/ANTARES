<?php
session_start();
include($_SERVER["DOCUMENT_ROOT"]."/settings.php");
include($_SERVER["DOCUMENT_ROOT"]."/common/common.php");
include($_SERVER["DOCUMENT_ROOT"]."/auth/common.php");
include($_SERVER["DOCUMENT_ROOT"]."/common/pakdb.php");

onlyAllowAdmin();

if( $_SERVER["REQUEST_METHOD"]!=="POST"){
	header('HTTP/1.0 405');
	echo "{}";
	exit();
}
if( ! isset($_POST["id"]) || ! ctype_digit((string)$_POST["id"]) ){
	header('HTTP/1.0 400');
	echo '{"message":"申請IDが不正です。","type":"error"}';
	exit();
}
if( ! isset($_POST["status"]) || ! array_key_exists($_POST["status"], PAK_REQUEST_STATUSES) ){
	header('HTTP/1.0 400');
	echo '{"message":"ステータスが不正です。","type":"error"}';
	exit();
}

$id=(int)$_POST["id"];
$status=$_POST["status"];

$db=getPakRequestDB();
$exists=$db->prepare("SELECT COUNT(*) FROM pak_requests WHERE id = ?");
$exists->execute([$id]);
if($exists->fetchColumn()==0){
	header('HTTP/1.0 404');
	echo '{"message":"指定された申請が見つかりません。","type":"error"}';
	exit();
}

$statement=$db->prepare("UPDATE pak_requests SET status = ? WHERE id = ?");
$statement->execute([$status, $id]);

echo json_encode(["id"=>$id, "status"=>$status], JSON_UNESCAPED_UNICODE);

?>