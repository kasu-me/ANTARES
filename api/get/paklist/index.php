<?php
session_start();
include($_SERVER["DOCUMENT_ROOT"]."/settings.php");
include($_SERVER["DOCUMENT_ROOT"]."/common/common.php");
include($_SERVER["DOCUMENT_ROOT"]."/auth/common.php");
include($_SERVER["DOCUMENT_ROOT"]."/common/pakdb.php");

onlyAllowAuthenticated();

$db=getPakRequestDB();
$rows=$db->query("SELECT id, author, file_name, description, status, requested_at FROM pak_requests ORDER BY requested_at, id")->fetchAll();

$result=[];

//ステータスの一覧(表示順)
$result["statuses"]=[];
foreach (PAK_REQUEST_STATUSES as $code => $label) {
	array_push($result["statuses"],["code"=>$code,"label"=>$label]);
}

$result["list"]=[];
foreach ($rows as $row) {
	$resultElement=[];
	$resultElement["id"]=(int)$row["id"];
	$resultElement["author"]=$row["author"];
	$resultElement["fileName"]=$row["file_name"];
	$resultElement["description"]=$row["description"];
	$resultElement["status"]=$row["status"];
	$resultElement["requestedAt"]=$row["requested_at"];
	array_push($result["list"],$resultElement);
}

$result_json=json_encode($result, JSON_UNESCAPED_UNICODE);

echo $result_json;

?>