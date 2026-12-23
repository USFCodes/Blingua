const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');

const r2 = new S3Client({
    region: 'auto',
    endpoint: process.env.ENDPOINTURLCF,
    credentials: {
        accessKeyId: process.env.ACESSKEYCF, 
        secretAccessKey: process.env.SECRETACCESSKEYCF,
    }
})

async function uploadFoto (file){
    const foto = await sharp(file).resize({width: 800, withoutEnlargement: true}).webp({quality: 75}).toBuffer();
    const fileName = `${Date.now()}.webp`;

    await r2.send(
        new PutObjectCommand({
            Bucket: 'peng',
            Key: fileName,
            Body: foto,
            ContentType: 'image/webp'
        })
    )

    return `${process.env.PDURLCF}/${fileName}`;
}

async function deleteFoto(file){
    if (!file || !file.startsWith(process.env.PDURLCF)) return;
    const foto = file.split('/').pop();
    await r2.send(
        new DeleteObjectCommand({
            Bucket: 'peng',
            Key: foto
        })
    )
}

module.exports = {uploadFoto, deleteFoto};